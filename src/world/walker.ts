import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm'

/**
 * Suraj and Kai on their feet. Same two models as the home page, but there they
 * sit and fall in screen space; here they have to walk through a real place, so
 * the motion is a gait driven by distance travelled rather than by a clock.
 */

const damp = (a: number, b: number, l: number, dt: number) => a + (b - a) * (1 - Math.exp(-l * dt))
const turn = (a: number, b: number, l: number, dt: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * (1 - Math.exp(-l * dt))

type Paint = T.Material & {
  isOutline?: boolean
  color?: T.Color
  emissive?: T.Color
  shadeColorFactor?: T.Color
  matcapFactor?: T.Color
  parametricRimColorFactor?: T.Color
  parametricRimFresnelPowerFactor?: number
  parametricRimLiftFactor?: number
  rimLightingMixFactor?: number
  outlineColorFactor?: T.Color
  outlineWidthFactor?: number
}

/** Colours to match the home page: he is flesh in moonlight, she is light herself. */
function paint(m: Paint, light: boolean) {
  const n = m.name
  const set = (c: string, shade: string) => {
    m.color?.set(c)
    m.shadeColorFactor?.set(shade)
  }
  m.matcapFactor?.set(0)
  m.parametricRimFresnelPowerFactor = 3.2
  m.parametricRimLiftFactor = 0.02
  m.rimLightingMixFactor = 0
  m.parametricRimColorFactor?.set(light ? '#d8fffb' : '#6fc4e4')
  if (light) {
    // a shade under white: she glows, and pure white would clip to a blank
    set(/SKIN/i.test(n) ? '#e8d6d4' : '#cddbe8', /SKIN/i.test(n) ? '#b096b4' : '#7189c0')
    m.emissive?.set(/Iris|High/i.test(n) ? '#2a5a66' : '#0d2230')
  } else if (/SKIN/i.test(n)) set('#d9ab8c', '#8f6472')
  else if (/Iris/i.test(n)) set('#c98a5c', '#8a5a48')
  else if (/HAIR/i.test(n)) set('#c9d2e6', '#6f7fa8')
  else if (/Tops/i.test(n)) set('#54808f', '#24465f')
  else if (/Bottoms/i.test(n)) {
    set('#9fb4dc', '#4c608c')
    m.parametricRimColorFactor?.set('#17324c')
  } else if (/Shoes/i.test(n)) set('#ffffff', '#8fb0c8')
  m.needsUpdate = true
}

export type Cue = {
  speed: number
  /** body heading, and where the eyes go in world space */
  heading: number
  look: T.Vector3 | null
  talk: boolean
  mood: string
  /** hold a hand out towards whatever they are showing */
  show: number
}

export class Walker {
  readonly root = new T.Group()
  readonly head = new T.Vector3()
  heading = Math.PI
  private phase = 0
  private pace = 0
  private yaw = 0
  private pitch = 0
  private show = 0
  private talk = 0
  private lean = 0
  private blinkAt = 2
  private face: Record<string, number> = { happy: 0, sad: 0, angry: 0, relaxed: 0, Surprised: 0 }
  private readonly eyes = new T.Object3D()
  private readonly flip: number
  private readonly hipY: number
  private readonly tmp = new T.Vector3()

  constructor(readonly vrm: VRM, readonly light: boolean) {
    this.flip = vrm.meta.metaVersion === '0' ? -1 : 1
    VRMUtils.rotateVRM0(vrm)
    this.root.add(vrm.scene, this.eyes)
    if (vrm.lookAt) vrm.lookAt.target = this.eyes
    this.hipY = this.bone('hips')!.position.y
    this.root.traverse((o) => {
      o.frustumCulled = false
      const mat = (o as T.Mesh).material as Paint | Paint[] | undefined
      if (mat) for (const m of [mat].flat()) {
        if (!m.isOutline) paint(m, light)
        else {
          // drawn at this size the full outline breaks up into specks along the hair
          m.outlineWidthFactor = (m.outlineWidthFactor ?? 0) * 0.35
          if (light) m.outlineColorFactor?.set('#5fd8d6')
        }
      }
    })
  }

  private bone(n: string) {
    return this.vrm.humanoid.getNormalizedBoneNode(n as never)
  }

  private rot(n: string, x: number, y = 0, z = 0) {
    this.bone(n)?.rotation.set(x * this.flip, y, z * this.flip)
  }

  /** Hair and cloth remember the last frame, so a jump has to clear them. */
  settle() {
    this.root.updateMatrixWorld(true)
    this.vrm.springBoneManager?.reset()
  }

  update(dt: number, t: number, cue: Cue, still: boolean) {
    this.heading = turn(this.heading, cue.heading, this.light ? 5 : 9, dt)
    this.root.rotation.y = this.heading
    this.pace = damp(this.pace, cue.speed, 9, dt)
    const run = T.MathUtils.clamp((this.pace - 1.3) / 3.4, 0, 1)
    const go = T.MathUtils.clamp(this.pace / 1.2, 0, 1)
    // one full cycle per stride, and a stride gets longer as he speeds up
    this.phase += (this.pace * dt * Math.PI * 2) / T.MathUtils.lerp(1.35, 2.75, run)
    this.show = damp(this.show, cue.show, 4, dt)
    this.talk = damp(this.talk, cue.talk ? 1 : 0, 14, dt)

    // ---- eyes and head: turn towards the thing, but never past the shoulder
    let yaw = 0
    let pitch = 0
    if (cue.look) {
      const d = this.tmp.copy(cue.look).sub(this.head)
      const a = Math.atan2(d.x, d.z) - this.heading
      const rel = Math.atan2(Math.sin(a), Math.cos(a))
      if (Math.abs(rel) < 2.1) {
        yaw = T.MathUtils.clamp(rel, -1.05, 1.05)
        pitch = T.MathUtils.clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.45, 0.4)
      }
    }
    this.yaw = damp(this.yaw, yaw, 5, dt)
    this.pitch = damp(this.pitch, pitch, 5, dt)
    const breathe = still ? 0 : Math.sin(t * 1.5)
    const nod = this.talk * Math.sin(t * 5.3) * 0.04
    this.lean = damp(this.lean, this.light ? this.pace * 0.07 : 0.03 * go + run * 0.13, 5, dt)
    this.rot('neck', this.pitch * 0.4 + nod, this.yaw * 0.4)
    this.rot('head', this.pitch * 0.5 - this.lean * 0.7 - breathe * 0.012, this.yaw * 0.45, this.talk * Math.sin(t * 2.1) * 0.04)

    if (this.light) this.drift(t, breathe, still)
    else this.gait(breathe, run, go)

    // ---- the free hand that shows you the work
    const s = this.show
    if (s > 0.01) {
      const wave = Math.sin(t * 1.7) * 0.06
      const up = this.bone('leftUpperArm')
      const lo = this.bone('leftLowerArm')
      if (up && lo) {
        const f = this.flip
        up.rotation.set(T.MathUtils.lerp(up.rotation.x, (-0.55 + wave) * f, s), T.MathUtils.lerp(up.rotation.y, 0, s), T.MathUtils.lerp(up.rotation.z, -0.72 * f, s))
        lo.rotation.set(0, T.MathUtils.lerp(lo.rotation.y, -0.55 - wave, s), 0)
      }
      this.rot('leftHand', 0, 0, 0.25 * s)
    }

    // ---- face
    const e = this.vrm.expressionManager
    if (e) {
      const want: Record<string, number> = { laugh: 'happy', hello: 'happy', tease: 'happy', annoyed: 'angry', down: 'sad', soft: 'relaxed', viewer: 'Surprised' }[cue.mood] as never
      for (const k in this.face) {
        this.face[k] = damp(this.face[k], k === (want as unknown as string) ? 0.6 : 0, 6, dt)
        e.setValue(k, this.face[k])
      }
      const o = 0.5 + 0.5 * Math.sin(t * 13)
      const m = this.talk * (0.65 + 0.35 * Math.sin(t * 4.1))
      e.setValue('aa', m * (0.22 + 0.4 * o))
      e.setValue('ih', m * 0.3 * (1 - o))
      e.setValue('oh', m * 0.25 * (0.5 + 0.5 * Math.sin(t * 7.3)))
      if (t > this.blinkAt) this.blinkAt = t + 1.8 + Math.random() * 3.6
      e.setValue('blink', this.blinkAt - t < 0.13 ? 1 : 0)
    }
    const a = this.yaw * 0.95
    this.eyes.position.set(Math.sin(a) * 3, 1.45 - Math.sin(this.pitch) * 3, Math.cos(a) * 3)
    this.vrm.update(Math.min(dt, 0.033))
    this.bone('head')?.getWorldPosition(this.head)
  }

  /** Feet on the ground: thighs swing, the trailing knee folds, arms answer. */
  private gait(breathe: number, run: number, go: number) {
    const p = this.phase
    const s = Math.sin(p)
    const c = Math.cos(p)
    const A = go * T.MathUtils.lerp(0.4, 0.72, run)
    const K = go * T.MathUtils.lerp(0.75, 1.5, run)
    const hips = this.bone('hips')!
    hips.position.y = this.hipY - 0.012 + go * (Math.cos(p * 2 + 0.5) * T.MathUtils.lerp(0.014, 0.045, run) - 0.02 - run * 0.03) + breathe * 0.002
    this.rot('hips', this.lean * 0.4, s * 0.13 * go, c * 0.03 * go + (1 - go) * 0.025)
    this.rot('spine', this.lean * 0.6, -s * 0.12 * go, -c * 0.03 * go - (1 - go) * 0.03)
    this.rot('chest', breathe * 0.014, -s * 0.12 * go)
    const leg = (side: 'left' | 'right', sw: number, cs: number, out: number) => {
      this.rot(`${side}UpperLeg`, -(sw * A + 0.12 * run * go) - 0.01, 0, out)
      this.rot(`${side}LowerLeg`, 0.05 + K * Math.max(0, cs * 0.92 + 0.12) ** 1.3 * 0.9 + go * 0.1)
      this.rot(`${side}Foot`, sw * A * 0.35 - 0.04 + go * Math.max(0, -cs) * Math.max(0, -sw) * 0.9)
    }
    leg('left', s, c, 0.035 * (1 - go))
    leg('right', -s, -c, -0.055 * (1 - go))
    const swing = go * T.MathUtils.lerp(0.34, 0.68, run)
    const bend = 0.2 + run * go * 1.15
    const idle = 1 - go // hands find the hoodie pocket when he stops
    this.rot('leftUpperArm', s * swing + 0.05 + idle * 0.22, 0, -1.29 + run * go * 0.1 + idle * 0.09 - breathe * 0.012)
    this.rot('rightUpperArm', -s * swing + 0.05 + idle * 0.22, 0, 1.29 - run * go * 0.1 - idle * 0.09 + breathe * 0.012)
    this.rot('leftLowerArm', 0, (-bend + s * swing * 0.35) * go - idle * 0.8, -idle * 0.72)
    this.rot('rightLowerArm', 0, (bend + s * swing * 0.35) * go + idle * 0.8, idle * 0.72)
    this.fingers(0.32 + run * 0.6)
  }

  /** She has no weight: legs trail, arms hang wide, everything is slow. */
  private drift(t: number, breathe: number, still: boolean) {
    const k = still ? 0 : 1
    const hips = this.bone('hips')!
    hips.position.y = this.hipY + 0.2 + k * Math.sin(t * 1.15) * 0.05
    this.rot('hips', this.lean, 0, k * Math.sin(t * 0.8) * 0.02)
    this.rot('spine', 0.02 + breathe * 0.01)
    this.rot('chest', breathe * 0.014)
    this.rot('leftUpperLeg', 0.08 + this.lean * 0.5 + k * Math.sin(t * 1.1) * 0.05, 0, 0.03)
    this.rot('rightUpperLeg', -0.2 + this.lean * 0.7 + k * Math.sin(t * 1.1 + 1.4) * 0.05, 0, -0.02)
    this.rot('leftLowerLeg', 0.28)
    this.rot('rightLowerLeg', 0.62)
    this.rot('leftFoot', 0.5)
    this.rot('rightFoot', 0.55)
    this.rot('leftUpperArm', 0.2 + this.lean, 0, -1.2 - k * Math.sin(t * 0.9) * 0.04)
    this.rot('rightUpperArm', -0.12 + this.lean, 0, 1.16 + k * Math.sin(t * 0.9 + 0.6) * 0.04)
    this.rot('leftLowerArm', 0, -0.3, -0.12)
    this.rot('rightLowerArm', 0, 0.95 + k * Math.sin(t * 0.7) * 0.06, 0.5)
    this.fingers(0.2)
  }

  private fingers(curl: number) {
    const f = [['Index', 0], ['Middle', 0.06], ['Ring', 0.12], ['Little', 0.18]] as const
    for (const [n, w] of f)
      for (const j of ['Proximal', 'Intermediate', 'Distal']) {
        this.rot(`left${n}${j}`, 0, 0, -(curl + w))
        this.rot(`right${n}${j}`, 0, 0, curl + w)
      }
  }

  dispose() {
    VRMUtils.deepDispose(this.vrm.scene)
  }
}

/** The models ship gzipped; the home page has usually cached them already. */
export async function loadWalker(name: 'suraj' | 'kai', signal: AbortSignal): Promise<Walker> {
  const loader = new GLTFLoader()
  loader.register((p) => new VRMLoaderPlugin(p))
  const res = await fetch(`/aibro/models/${name}.bin`, { signal })
  if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`)
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const gltf = await loader.parseAsync(buf, '')
  return new Walker(gltf.userData.vrm as VRM, name === 'kai')
}

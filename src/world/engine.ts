import * as T from 'three'
import LINES from '../aibro/lines.js'
import { ISLES, type Isle } from './isles'
import { board, clamp, clod, edge, flowers, ink, letters, materials, mound, pine, rnd, smooth, turf, type Shared } from './build'
import { exhibit, type Piece } from './exhibits'
import { loadWalker, type Cue, type Walker } from './walker'

/**
 * The world itself, kept out of React: it runs every frame, and React only
 * hears about it when something a person can read has changed.
 */
export type Caption = { who: 'S' | 'A'; text: string } | null
export type Listeners = {
  isle: (i: number) => void
  dawn: (on: boolean) => void
  caption: (c: Caption) => void
  ready: () => void
}

const UP = new T.Vector3(0, 1, 0)
const STONES = 7
const damp = (a: number, b: number, l: number, dt: number) => a + (b - a) * (1 - Math.exp(-l * dt))
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)

type Place = Isle & {
  i: number
  seed: number
  /** which side the screen stands on: 1 is the reader's right */
  side: number
  n: T.Vector3
  right: T.Vector3
  screen: T.Vector3
  /** where he stops: beside the screen, or in front of it on a tall phone */
  stand: T.Vector3
  wide: T.Vector3
  tall: T.Vector3
  solid: [number, number, number][]
  group: T.Group
  grass: T.Mesh<T.InstancedBufferGeometry>
  blades: number
  shown: number
  piece?: Piece
  boards: { on: T.IUniform; near: T.IUniform }[]
  skyC: T.Color[]
}

export class Engine {
  private readonly renderer: T.WebGLRenderer
  private readonly scene = new T.Scene()
  private readonly cam = new T.PerspectiveCamera(42, 1, 0.1, 900)
  private readonly u: Shared
  private readonly mats
  private readonly places: Place[]
  private readonly stones: { m: T.Group; home: T.Vector3; seg: number; k: number; v: number; o: number; wait: number }[] = []
  private readonly drifters: { m: T.Mesh; y: number; s: number }[] = []
  private readonly still: boolean
  private readonly abort = new AbortController()
  private readonly audio = new Audio()
  private readonly key = new T.DirectionalLight('#bfe0ff', 1.7)
  private readonly amb = new T.AmbientLight('#6f9cd6', 1)
  private readonly glow = new T.PointLight('#8ffcf0', 0, 3.4, 1.4)
  private readonly halo: T.Sprite
  private suraj?: Walker
  private kai?: Walker

  /** where he is, and where he is going */
  readonly pos = V(-1.6, 0, 1.4)
  private readonly vel = V()
  private readonly kaiPos = V(-3, 0, 0.6)
  private readonly kaiVel = V()
  private heading = Math.PI
  private route: T.Vector3[] = []
  private stuck = 0
  private toIsle = -1
  private keys = new Set<string>()
  private isle = -1
  private started = false
  private frame = 1
  private restFor = 0
  private camYaw = Math.PI
  private camTilt = 0.02
  private readonly eye = V(0, 3, 12)
  private readonly aim = V(0, 2, 0)
  private drag: { id: number; x: number; y: number; moved: number; at: number } | null = null
  private t = 0
  private last = 0
  private raf = 0
  private slow = 0
  private count = 0
  private quality: number
  private portrait = false
  private isDawn = false
  private talk: { lines: [string, number, number, string, string][]; clock: number; i: number } | null = null
  private heard = new Set<string>()
  private line: [string, number, number, string, string] | null = null
  private dead = false

  constructor(private readonly host: HTMLElement, private readonly on: Listeners, start = 0) {
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const phone = matchMedia('(pointer: coarse)').matches
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.quality = Math.min(devicePixelRatio, phone ? 1.5 : 1.75)
    this.renderer.setPixelRatio(this.quality)
    this.renderer.info.autoReset = true
    host.appendChild(this.renderer.domElement)

    const C = ISLES[0].sky.map(ink)
    this.u = {
      uT: { value: 0 }, uDay: { value: 0 }, uP: { value: this.pos }, uGlow: { value: new T.Vector4() },
      c0: { value: C[0] }, c1: { value: C[1] }, c2: { value: C[2] },
      uMoon: { value: V(0.1, 0.165, -1).normalize() }, uWind: { value: this.still ? 0.25 : 1 }, uPx: { value: 1000 },
    }
    this.mats = materials(this.u)
    const sky = new T.Mesh(new T.SphereGeometry(400, 32, 20), this.mats.sky)
    sky.frustumCulled = false
    sky.renderOrder = -1
    this.scene.add(sky, this.key, this.key.target, this.amb, this.glow, letters(this.u, phone ? 50 : 90))

    // a soft light that travels with Kai
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'rgba(143,252,240,.5)')
    r.addColorStop(0.4, 'rgba(110,220,220,.14)')
    r.addColorStop(1, 'rgba(90,200,210,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }))
    this.halo.scale.setScalar(4)
    this.halo.visible = false
    this.scene.add(this.halo)

    this.places = ISLES.map((s, i) => this.place(s, i, phone ? 17000 : 62000))
    this.bridges(phone)
    this.debris(phone)

    this.resize()
    this.jump(clamp(start, 0, ISLES.length - 1))
    addEventListener('resize', this.resize)
    addEventListener('keydown', this.keydown)
    addEventListener('keyup', this.keyup)
    addEventListener('blur', this.release)
    document.addEventListener('visibilitychange', this.hush)
    const el = this.renderer.domElement
    el.addEventListener('pointerdown', this.down)
    el.addEventListener('pointermove', this.move)
    el.addEventListener('pointerup', this.up)
    el.addEventListener('pointercancel', this.cancel)
    this.raf = requestAnimationFrame(this.tick)

    // the place is worth seeing before they arrive, so nothing waits for them
    void Promise.all([loadWalker('suraj', this.abort.signal), loadWalker('kai', this.abort.signal)])
      .then(([s, k]) => {
        if (this.dead) return void (s.dispose(), k.dispose())
        this.suraj = s
        this.kai = k
        k.root.scale.setScalar(0.92)
        this.scene.add(s.root, k.root)
        this.halo.visible = true
        this.arrive()
        this.on.ready()
      })
      .catch((e) => {
        if (!this.dead) {
          console.warn('The two of them could not load:', e)
          this.on.ready()
        }
      })
  }

  // ------------------------------------------------------------------ building

  private place(s: Isle, i: number, blades: number): Place {
    const prev = ISLES[i - 1] ?? { x: 0, z: 26 }
    const next = ISLES[i + 1] ?? { x: s.x - 1, z: s.z - 26 }
    const seed = i * 3.7 + 1.3
    // the screen half-faces the way you arrive, on the side you do not leave by
    const a = Math.atan2(prev.x - s.x, prev.z - s.z) * 0.45
    const side = next.x < s.x ? 1 : -1
    const n = V(Math.sin(a), 0, Math.cos(a))
    const right = V(Math.cos(a), 0, -Math.sin(a))
    const c = V(s.x, s.y, s.z)
    const at = (d: number, w: number) => c.clone().addScaledVector(n, d).addScaledVector(right, w * side)
    const screen = at(-2.6, 3.1)
    const p: Place = {
      ...s, i, seed, side, n, right, screen, wide: s.exhibit ? at(1.1, -1.7) : at(0.6, 1.4), tall: s.exhibit ? at(3.4, 2.9) : at(0.6, 1.4), stand: V(), solid: [], group: new T.Group(),
      grass: null as never, blades, shown: 0, boards: [], skyC: s.sky.map(ink),
    }
    p.group.position.copy(c)
    p.group.add(new T.Mesh(clod(s.r, s.r * 0.95, seed), this.mats.earth))
    p.grass = turf(s.r, seed, blades, this.mats.grass) as Place['grass']
    p.group.add(p.grass, flowers(s.r, seed, 70, this.mats.flowers))

    // pines keep to the back and the flanks, where they frame and never block
    const trees = new T.InstancedMesh(PINE_GEO, this.mats.pine, 9)
    const m = new T.Matrix4()
    let k = 0
    for (let j = 0; j < 60 && k < 9; j++) {
      const th = a + Math.PI + (rnd(seed + j) - 0.5) * 3.5
      const R = edge(s.r, Math.atan2(Math.cos(th), Math.sin(th)), seed) * (0.8 + rnd(seed + j * 2.1) * 0.13)
      const x = Math.sin(th) * R
      const z = Math.cos(th) * R
      const w = V(s.x + x, 0, s.z + z)
      // leave the way in and the way out open, and a view of the moon
      const clear = (o: { x: number; z: number }) => {
        const dx = o.x - s.x
        const dz = o.z - s.z
        const l = Math.hypot(dx, dz)
        return Math.abs(x * dz - z * dx) / l > 3.4 || x * dx + z * dz < 0
      }
      if (!clear(prev) || !clear(next) || w.distanceTo(p.screen.clone().setY(0)) < 4.4 || Math.abs(x) < 2) continue
      const h = 0.75 + rnd(seed + j * 3.3) * 0.85
      m.makeRotationY(j).scale(V(h, h * (0.9 + rnd(j) * 0.3), h)).setPosition(x, mound(x, z, s.r, seed), z)
      trees.setMatrixAt(k++, m)
      p.solid.push([w.x, w.z, 0.45])
    }
    trees.count = k
    p.group.add(trees)
    this.scene.add(p.group)

    if (s.exhibit) {
      const rig = new T.Group()
      rig.position.copy(screen).setY(s.y + 2.75)
      rig.rotation.y = a
      const aniso = this.renderer.capabilities.getMaxAnisotropy()
      if (s.image) {
        const b = board(s.image.src, s.image.ratio, 3.25, this.u, aniso)
        p.boards.push(b)
        rig.add(b.mesh)
        if (s.second) {
          const b2 = board(s.second.src, s.second.ratio, 1.55, this.u, aniso)
          b2.mesh.position.set(side * 2.5, -1.2, 0.5)
          p.boards.push(b2)
          rig.add(b2.mesh)
        }
        for (const w of [-2.1, -0.7, 0.7, 2.1]) {
          const q = screen.clone().addScaledVector(right, w)
          p.solid.push([q.x, q.z, 0.75])
        }
        if (s.exhibit === 'treemap') for (const w of [-1.7, 0, 1.7]) {
          const q = screen.clone().addScaledVector(right, w).addScaledVector(n, 1.75)
          p.solid.push([q.x, q.z, 1.2])
        }
      } else for (const [d, w] of [[-1.6, -1.5], [-1.6, 0], [-1.6, 1.5], [0.2, -1.5], [0.2, 0], [0.2, 1.5], [1.6, -1.5], [1.6, 0], [1.6, 1.5]]) {
        const q = screen.clone().addScaledVector(n, d).addScaledVector(right, w)
        p.solid.push([q.x, q.z, 1.1])
      }
      p.piece = exhibit(s.exhibit, this.u, side, this.mats)
      p.piece.update(0, 0, 0)
      rig.add(p.piece.root)
      this.scene.add(rig)
    }
    return p
  }

  /** Stepping stones. They hang out of reach until you come to the edge. */
  private bridges(phone: boolean) {
    const kinds = [1.32, 1.12, 1.22].map((r, i) => {
      const seed = 60 + i * 5.1
      return { r, body: clod(r, 1.7, seed, 30, 4, 7), grass: turf(r, seed, phone ? 380 : 1300, this.mats.grass, 0.72) }
    })
    for (let s = 0; s < ISLES.length - 1; s++) {
      const [A, B] = [this.places[s], this.places[s + 1]]
      const [from, to] = this.span(A, B)
      for (let j = 0; j < STONES; j++) {
        const q = (j + 0.5) / STONES
        const kind = kinds[(s + j) % 3]
        const m = new T.Group()
        m.add(new T.Mesh(kind.body, this.mats.earth), new T.Mesh(kind.grass.geometry, this.mats.grass))
        const home = from.clone().lerp(to, q)
        home.y = this.height(home.x, home.z) - 0.22
        m.rotation.y = s * 2 + j
        m.visible = false
        this.scene.add(m)
        this.stones.push({ m, home, seg: s, k: 0, v: 0, o: j / STONES, wait: -1 })
      }
    }
  }

  /** Smaller pieces still hanging in the air, all the way to the horizon. */
  private debris(phone: boolean) {
    const kinds = [2.6, 1.6, 1].map((r, i) => ({ body: clod(r, r * 0.95, 90 + i * 7, 44, 5, 10), grass: turf(r, 90 + i * 7, Math.round(r * r * (phone ? 60 : 170)), this.mats.grass, 0.8) }))
    const n = phone ? 34 : 64
    for (let i = 0; i < n; i++) {
      const z = 14 - (i / n) * 262
      const w = (rnd(i + 7) < 0.5 ? -1 : 1) * (19 + rnd(i * 1.9) * 52)
      const m = new T.Mesh(kinds[i % 3].body, this.mats.earth)
      m.add(new T.Mesh(kinds[i % 3].grass.geometry, this.mats.grass))
      const y = (rnd(i * 2.7) - 0.45) * 17
      m.position.set(w, y, z)
      m.rotation.set((rnd(i) - 0.5) * 0.35, i, (rnd(i + 2) - 0.5) * 0.35)
      m.scale.setScalar(0.7 + rnd(i * 3.1) * 1.1)
      this.drifters.push({ m, y, s: i })
      this.scene.add(m)
    }
  }

  // ------------------------------------------------------------------ the ground

  private span(a: Isle, b: Isle): [T.Vector3, T.Vector3] {
    const p = V(a.x, 0, a.z)
    const q = V(b.x, 0, b.z)
    const d = q.clone().sub(p).normalize()
    return [p.addScaledVector(d, a.r * 0.95), q.addScaledVector(d, -b.r * 0.95)]
  }

  private height(x: number, z: number) {
    let best = -99
    let w = 0
    for (const p of this.places ?? []) {
      const d = Math.hypot(x - p.x, z - p.z)
      if (d < p.r + 0.4) {
        best = p.y + mound(x - p.x, z - p.z, p.r, p.seed)
        w = smooth(p.r + 0.4, p.r - 1.4, d)
      }
    }
    if (w === 1) return best
    let bridge = best
    let near = 9
    for (let i = 0; i < this.places.length - 1; i++) {
      const [f, t] = this.span(this.places[i], this.places[i + 1])
      const k = clamp(((x - f.x) * (t.x - f.x) + (z - f.z) * (t.z - f.z)) / f.distanceToSquared(t))
      const d = Math.hypot(x - f.x - (t.x - f.x) * k, z - f.z - (t.z - f.z) * k)
      if (d < near) {
        near = d
        bridge = this.places[i].y + (this.places[i + 1].y - this.places[i].y) * smooth(0, 1, k) + 0.12
      }
    }
    return near === 9 ? best : bridge + (best < -90 ? 0 : (best - bridge) * w)
  }

  private ground(v: T.Vector3) {
    v.y = this.height(v.x, v.z)
    return v
  }

  /** Keeps a point on solid land: off the screens, out of the trees, on the path. */
  private keep(v: T.Vector3, vel: T.Vector3) {
    for (const p of this.places) {
      if (Math.hypot(v.x - p.x, v.z - p.z) > p.r + 2) continue
      for (const [x, z, r] of p.solid) {
        const dx = v.x - x
        const dz = v.z - z
        const d = Math.hypot(dx, dz)
        const R = r + 0.35
        if (d < R && d > 1e-4) this.push(v, vel, (dx / d) * (R - d), (dz / d) * (R - d))
      }
    }
    let gap = 1e9
    let gx = 0
    let gz = 0
    const near = (x: number, z: number, r: number) => {
      const dx = x - v.x
      const dz = z - v.z
      const d = Math.hypot(dx, dz)
      if (d - r < gap) {
        gap = d - r
        gx = d > 1e-4 ? (dx / d) * Math.max(0, d - r) : 0
        gz = d > 1e-4 ? (dz / d) * Math.max(0, d - r) : 0
      }
    }
    for (const p of this.places) near(p.x, p.z, edge(p.r, Math.atan2(v.z - p.z, v.x - p.x), p.seed) - 0.75)
    for (let i = 0; i < this.places.length - 1; i++) {
      const [f, t] = this.span(this.places[i], this.places[i + 1])
      // the path runs a little way onto the grass: the rim is uneven, and he would catch on it
      const on = 3 / f.distanceTo(t)
      const k = clamp(((v.x - f.x) * (t.x - f.x) + (v.z - f.z) * (t.z - f.z)) / f.distanceToSquared(t), -on, 1 + on)
      near(f.x + (t.x - f.x) * k, f.z + (t.z - f.z) * k, 0.72)
    }
    if (gap > 0) this.push(v, vel, gx, gz)
  }

  /** lean the way he is heading so he walks round things rather than into them */
  private round(want: T.Vector3, l: number) {
    const [wx, wz] = [want.x, want.z]
    for (const p of this.places) {
      if (Math.hypot(this.pos.x - p.x, this.pos.z - p.z) > p.r + 4) continue
      for (const [x, z, r] of p.solid) {
        const [dx, dz] = [x - this.pos.x, z - this.pos.z]
        const along = dx * wx + dz * wz
        if (along < 0 || along > Math.min(l, r + 3)) continue
        const off = dx * wz - dz * wx // which side of his line it is on
        const R = r + 0.7
        if (Math.abs(off) > R) continue
        const lean = (off > 0 ? -1 : 1) * (1 - Math.abs(off) / R) * 1.6
        want.x += wz * lean
        want.z -= wx * lean
      }
    }
    want.normalize()
  }
  private push(v: T.Vector3, vel: T.Vector3, x: number, z: number) {
    v.x += x
    v.z += z
    const l = Math.hypot(x, z)
    if (l < 1e-6) return
    const into = (vel.x * x + vel.z * z) / l
    if (into < 0) {
      vel.x -= (into * x) / l
      vel.z -= (into * z) / l
    }
  }

  // ------------------------------------------------------------------ what the page can ask for

  begin() {
    if (this.started) return
    this.started = true
    this.arrive()
  }

  /** Walk there, along the stones, however many pieces away it is. */
  walkTo(i: number) {
    i = clamp(i, 0, this.places.length - 1)
    const here = this.nearest()
    const step = Math.sign(i - here)
    this.route = []
    for (let k = here; k !== i; k += step) {
      const [A, B] = step > 0 ? [k, k + 1] : [k - 1, k]
      const [f, t] = this.span(this.places[A], this.places[B])
      this.route.push(...(step > 0 ? [f, t] : [t, f]))
      // through the clearing in the middle, not whatever stands beside it
      if (k + step !== i) this.route.push(this.places[k + step].stand.clone())
    }
    this.route.push(this.places[i].stand.clone())
    this.toIsle = i
    this.stuck = 0
  }

  jump(i: number) {
    const p = this.places[i]
    this.pos.copy(this.ground(p.stand.clone()))
    this.vel.set(0, 0, 0)
    this.route = []
    this.kaiPos.copy(this.pos).addScaledVector(p.right, -p.side * 1.25).addScaledVector(p.n, -0.55)
    this.kaiVel.set(0, 0, 0)
    this.heading = Math.atan2(p.n.x, p.n.z) + p.side * 0.5
    this.frame = 1
    this.restFor = 9
    this.compose(p, this.eye, this.aim)
    for (const s of this.stones) if (s.seg < i) [s.k, s.v, s.wait] = [1, 0, 0]
    this.sky(1, 9)
    this.arrive()
  }

  sound(on: boolean) {
    this.audio.muted = !on
  }

  private arrive() {
    for (const w of [this.suraj, this.kai]) if (w) {
      w.heading = this.heading
      w.root.position.copy(w === this.suraj ? this.pos : this.kaiPos)
      w.settle()
    }
  }

  // ------------------------------------------------------------------ hands

  private keydown = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement
    if (e.metaKey || e.ctrlKey || e.altKey || el.closest?.('input,textarea,[popover]')) return
    const k = e.key.toLowerCase()
    if (!['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) return
    if (k.startsWith('arrow')) e.preventDefault()
    if (!this.started) return
    this.keys.add(k)
    if (k !== 'shift') this.route = []
  }
  private keyup = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())
  private release = () => this.keys.clear()

  private down = (e: PointerEvent) => {
    if (!this.started || this.drag) return
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, at: performance.now() }
    this.renderer.domElement.setPointerCapture(e.pointerId)
  }
  private move = (e: PointerEvent) => {
    const d = this.drag
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    d.moved += Math.hypot(dx, dy)
    d.x = e.clientX
    d.y = e.clientY
    if (d.moved < 7) return
    this.takeCamera()
    this.camYaw -= dx * 0.0055
    this.camTilt = clamp(this.camTilt + dy * 0.003, -0.12, 0.75)
    this.restFor = -4
  }
  private up = (e: PointerEvent) => {
    const d = this.drag
    if (!d || d.id !== e.pointerId) return
    this.drag = null
    if (d.moved > 7 || performance.now() - d.at > 600) return
    // a tap on the ground is an instruction to walk there
    const r = this.renderer.domElement.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.cam)
    const hit = ray.ray.intersectPlane(new T.Plane(UP, -this.pos.y), V())
    if (!hit) return
    const far = hit.clone().sub(this.pos)
    if (far.length() > 22) hit.copy(this.pos).add(far.setLength(22))
    this.route = [hit]
    this.toIsle = -1
    this.stuck = 0
  }
  private cancel = () => (this.drag = null)

  /** Hand the camera from a composed shot back to the player without a jump. */
  private takeCamera() {
    if (this.frame < 0.02) return
    const d = this.cam.getWorldDirection(V())
    if (this.frame > 0.98) this.camYaw = Math.atan2(d.x, d.z)
  }

  // ------------------------------------------------------------------ voices

  private speak(p: Place) {
    this.quiet()
    if (!p.part || this.heard.has(p.id)) return
    this.heard.add(p.id)
    const from = p.from ?? 0
    const lines = (LINES[p.part] ?? []).filter((l) => l[1] >= from - 0.1)
    this.talk = { lines, clock: from - 0.5, i: -1 }
    this.audio.src = `/aibro/audio/${p.part}.mp3`
    this.audio.currentTime = from
    this.audio.play().catch(() => {}) // muted or refused: the words still show, on their own clock
  }

  private quiet() {
    this.audio.pause()
    this.talk = null
    if (this.line) this.on.caption(null)
    this.line = null
  }

  private hush = () => {
    if (document.hidden) this.audio.pause()
    else if (this.talk) void this.audio.play().catch(() => {})
    this.last = 0
  }

  private converse(dt: number) {
    const k = this.talk
    if (!k) return
    k.clock = !this.audio.paused && this.audio.currentTime > 0 ? this.audio.currentTime : k.clock + dt
    const now = k.lines.find((l) => k.clock >= l[1] && k.clock < l[2] + 0.35) ?? null
    if (now !== this.line) {
      this.line = now
      this.on.caption(now && { who: now[0] as 'S' | 'A', text: now[3] })
    }
    if (k.clock > k.lines[k.lines.length - 1][2] + 0.5) this.quiet()
  }

  /** Where the speaker's words belong on the page, in CSS pixels. */
  mouth(who: 'S' | 'A') {
    const w = who === 'S' ? this.suraj : this.kai
    if (!w) return null
    const p = w.head.clone()
    p.y += 0.34
    p.project(this.cam)
    const b = this.host.getBoundingClientRect()
    return p.z > 1 ? null : { x: (p.x * 0.5 + 0.5) * b.width, y: (0.5 - p.y * 0.5) * b.height }
  }

  // ------------------------------------------------------------------ every frame

  private nearest() {
    let b = 0
    let d = 1e9
    for (const p of this.places) {
      const q = Math.hypot(this.pos.x - p.x, this.pos.z - p.z) - p.r
      if (q < d) {
        d = q
        b = p.i
      }
    }
    return b
  }

  private input(dt: number) {
    let x = 0
    let z = 0
    const k = this.keys
    if (k.has('w') || k.has('arrowup')) z += 1
    if (k.has('s') || k.has('arrowdown')) z -= 1
    if (k.has('a') || k.has('arrowleft')) x -= 1
    if (k.has('d') || k.has('arrowright')) x += 1
    const want = V()
    let speed = k.has('shift') ? 6.6 : 4.5
    if (x || z) {
      this.takeCamera()
      const f = this.cam.getWorldDirection(V()).setY(0).normalize()
      want.addScaledVector(f, z).addScaledVector(V().crossVectors(f, UP), x).normalize()
      // steering sideways slowly brings the camera round behind him
      this.camYaw -= x * dt * 0.75
    } else if (this.route.length) {
      const go = this.route[0].clone().sub(this.pos).setY(0)
      const l = go.length()
      const last = this.route.length === 1
      if (l < (last ? 0.18 : 1.1)) {
        this.route.shift()
        return
      }
      if (this.toIsle >= 0) speed = 5.4
      want.copy(go.divideScalar(l))
      this.round(want, l)
      if (last) speed *= clamp(l / 1.5, 0.3, 1)
      if (this.toIsle >= 0 && !this.drag && this.restFor >= 0) {
        this.takeCamera()
        const a = Math.atan2(want.x, want.z)
        this.camYaw += Math.atan2(Math.sin(a - this.camYaw), Math.cos(a - this.camYaw)) * (1 - Math.exp(-1.7 * dt))
      }
      this.stuck = this.vel.length() < 0.7 ? this.stuck + dt : 0
      if (this.stuck > 0.8) this.route = []
    }
    const a = 1 - Math.exp(-(want.lengthSq() ? 8 : 11) * dt)
    this.vel.x += (want.x * speed - this.vel.x) * a
    this.vel.z += (want.z * speed - this.vel.z) * a
  }

  private walk(dt: number) {
    this.input(dt)
    this.pos.x += this.vel.x * dt
    this.pos.z += this.vel.z * dt
    this.keep(this.pos, this.vel)
    this.pos.y = damp(this.pos.y, this.height(this.pos.x, this.pos.z), 14, dt)
    const speed = Math.hypot(this.vel.x, this.vel.z)
    const i = this.nearest()
    const p = this.places[i]
    const here = Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r * 0.92
    this.restFor = speed > 0.35 || this.drag ? Math.min(0, this.restFor) : this.restFor + dt
    if (speed > 0.35) this.heading = Math.atan2(this.vel.x, this.vel.z)
    const settled = this.restFor > 0.25 && here
    // at rest beside the work he turns half to you and half to it
    if (settled && this.pos.distanceTo(p.stand) < 3.2) this.heading = Math.atan2(p.n.x, p.n.z) + p.side * 0.5

    if (here && i !== this.isle && this.started) {
      this.isle = i
      this.on.isle(i)
      if (i === 0 || this.toIsle < 0 || this.toIsle === i) this.speak(p)
    }

    // ---- Kai keeps a loose place at his shoulder
    const h = settled ? Math.atan2(p.n.x, p.n.z) : this.heading
    const off = settled
      ? V().addScaledVector(p.right, -p.side * 1.25).addScaledVector(p.n, -0.55)
      : V(-Math.cos(h) * 1.05 - Math.sin(h) * 0.75, 0, Math.sin(h) * 1.05 - Math.cos(h) * 0.75)
    const goal = this.pos.clone().add(off)
    this.kaiVel.addScaledVector(goal.sub(this.kaiPos).setY(0), 14 * dt).multiplyScalar(Math.exp(-5.6 * dt))
    this.kaiPos.addScaledVector(this.kaiVel, dt)
    this.kaiPos.y = damp(this.kaiPos.y, this.pos.y, 6, dt)

    // ---- the two of them
    const said = this.line
    const ks = Math.hypot(this.kaiVel.x, this.kaiVel.z)
    const facing = settled ? Math.atan2(p.n.x, p.n.z) + p.side * 0.35 : ks > 0.6 ? Math.atan2(this.kaiVel.x, this.kaiVel.z) : (this.kai?.heading ?? 0)
    const cue = (who: 'S' | 'A'): Cue => {
      const mine = said?.[0] === who
      const other = who === 'S' ? this.kai : this.suraj
      const look = settled ? (said ? (mine && said[4] !== 'explain' ? this.cam.position : other?.head ?? null) : this.cam.position) : null
      return { speed: who === 'S' ? speed : ks, heading: who === 'S' ? this.heading : facing, look, talk: mine, mood: mine ? said[4] : '', show: 0 }
    }
    if (this.suraj) {
      this.suraj.root.position.copy(this.pos)
      const c = cue('S')
      c.show = settled && p.exhibit && (c.talk || !said) && this.restFor < 3 ? 0.8 : 0
      this.suraj.update(dt, this.t, c, this.still)
    }
    if (this.kai) {
      this.kai.root.position.copy(this.kaiPos)
      const c = cue('A')
      c.show = c.talk && c.mood === 'explain' ? 0.75 : 0
      this.kai.update(dt, this.t + 3, c, this.still)
      this.halo.position.copy(this.kaiPos).setY(this.kaiPos.y + 1.15)
      this.glow.position.copy(this.kaiPos).setY(this.kaiPos.y + 1.2)
    }
    return { p, here }
  }

  /** The composed shot for a stop: the screen on one side, the two of them on
   *  the other, and the lower part of the frame left quiet for the words. */
  private compose(p: Place, eye: T.Vector3, aim: T.Vector3) {
    const base = V(p.x, p.y, p.z)
    const put = (d: number, w: number, h: number, out: T.Vector3) => out.copy(base).addScaledVector(p.n, d).addScaledVector(p.right, w * p.side).setY(p.y + h)
    if (!p.exhibit) {
      if (this.portrait) {
        put(8.6, 1.4, 1.5, eye)
        put(-4, 1.4, 2.6, aim)
      } else {
        put(7.4, p.i ? 1.2 : -0.4, 1.45, eye)
        put(-4, p.i ? 1.2 : -0.6, 2.35, aim)
      }
      return
    }
    if (this.portrait) {
      const w = p.exhibit === 'steps' ? 2.95 : 2.55 // the steps are wider than a screen
      put(p.exhibit === 'steps' ? 13.4 : 12.4, w, 3.3, eye)
      put(-2.6, w, 0.95, aim)
    } else {
      put(8.9, 0.95, 2.05, eye)
      put(-3, 1.0, 1.85, aim)
    }
  }

  private camera(dt: number, p: Place, here: boolean) {
    const want = !this.started || (here && this.restFor > 0.35 && this.pos.distanceTo(p.stand) < 3.4) ? 1 : 0
    const was = this.frame
    this.frame = damp(this.frame, want, want ? 1.9 : 3, dt)
    if (want && was < 0.02) this.frame = 0.02
    const w = smooth(0, 1, this.frame)
    const dist = this.portrait ? 7.6 : 6.1
    const y = this.camYaw
    const eye = V(this.pos.x - Math.sin(y) * dist * Math.cos(this.camTilt), this.pos.y + 1.75 + dist * (0.12 + Math.sin(this.camTilt)), this.pos.z - Math.cos(y) * dist * Math.cos(this.camTilt))
    const aim = V(this.pos.x + Math.sin(y) * 2, this.pos.y + 1.95, this.pos.z + Math.cos(y) * 2)
    if (w > 0.001) {
      const e = V()
      const a = V()
      this.compose(p, e, a)
      if (!this.still) {
        e.addScaledVector(p.right, Math.sin(this.t * 0.16) * 0.28)
        e.y += Math.sin(this.t * 0.21) * 0.07
      }
      eye.lerp(e, w)
      aim.lerp(a, w)
    }
    const l = 1 - Math.exp(-(this.still ? 14 : 5.5) * dt)
    this.eye.lerp(eye, l)
    this.aim.lerp(aim, 1 - Math.exp(-(this.still ? 14 : 7) * dt))
    this.cam.position.copy(this.eye)
    this.cam.lookAt(this.aim)
  }

  private sky(dt: number, rate = 0.7) {
    // blend by how far along the path he is, so the colour turns while you cross
    const P = this.places
    let i = 0
    while (i < P.length - 2 && this.pos.z < P[i + 1].z) i++
    const k = smooth(0.15, 0.85, clamp((P[i].z - this.pos.z) / (P[i].z - P[i + 1].z)))
    const c = V()
    ;['c0', 'c1', 'c2'].forEach((n, j) => {
      const u = this.u[n].value as T.Color
      const a = P[i].skyC[j]
      const b = P[i + 1].skyC[j]
      c.set(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k)
      u.setRGB(damp(u.r, c.x, rate, dt), damp(u.g, c.y, rate, dt), damp(u.b, c.z, rate, dt), T.LinearSRGBColorSpace)
    })
    const end = P[P.length - 1]
    const day = smooth(end.z + 24, end.z + 3, this.pos.z)
    const d = (this.u.uDay.value = damp(this.u.uDay.value, day, rate, dt))
    if (d > 0.5 !== this.isDawn) {
      this.isDawn = d > 0.5
      this.on.dawn(this.isDawn)
    }
    this.key.color.set('#bfe0ff').lerp(new T.Color('#ffffff'), d)
    this.key.intensity = 1.7 + d * 1.2
    this.amb.color.set('#6f9cd6').lerp(new T.Color('#e6f6ff'), d)
    this.amb.intensity = 1.05 + d * 0.8
    this.glow.intensity = 0.35 * (1 - d)
    ;(this.halo.material as T.SpriteMaterial).opacity = 0.75 * (1 - d)
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick)
    if (document.hidden) return
    const real = this.last ? (now - this.last) / 1000 : 0.016
    this.last = now
    this.step(Math.min(real, 0.05))
    this.watch(real)
  }

  /** One frame. Public so a test can run the world without waiting for it. */
  step(dt: number, draw = true) {
    this.t += dt
    this.u.uT.value = this.t
    this.converse(dt)
    const { p, here } = this.walk(dt)
    this.camera(dt, p, here)
    this.sky(dt)
    // moonlight bounced back at them from over your left shoulder, so faces read
    this.key.position.copy(this.pos).add(V(-1.6, 1.9, 3).applyQuaternion(this.cam.quaternion))
    this.key.target.position.copy(this.pos)

    const g = this.u.uGlow.value as T.Vector4
    for (const q of this.places) {
      const d = Math.hypot(this.pos.x - q.x, this.pos.z - q.z)
      const far = Math.max(0, this.cam.position.distanceTo(q.group.position) - q.r)
      q.grass.geometry.instanceCount = Math.round(q.blades * (far > 85 ? 0 : clamp(1.05 - far / 60, 0.14, 1)))
      q.group.visible = far < 150
      if (!q.piece) continue
      // the work comes alive as you walk up to it, and stays that way
      if (d < q.r + 3 && this.started) q.shown = Math.min(1, q.shown + dt / 2.6)
      for (const b of q.boards) {
        b.on.value = 0.55 + 0.45 * smooth(0, 0.35, q.shown)
        b.near.value = smooth(40, 25, d) // only ever one screen ahead of you
      }
      if (far < 70) q.piece.update(q.shown, this.t, dt)
      if (q === p) g.set(q.screen.x, q.y + 1.4, q.screen.z, damp(g.w, q.shown, 3, dt))
    }

    // the stones come up out of the dark to meet him, each with its own weight
    for (const s of this.stones) {
      const [a, b] = [this.places[s.seg], this.places[s.seg + 1]]
      const near = Math.min(Math.hypot(this.pos.x - a.x, this.pos.z - a.z) - a.r, Math.hypot(this.pos.x - b.x, this.pos.z - b.z) - b.r)
      // nearest stone first, whichever end he is coming from
      if (this.started && near < 0 && s.wait < 0) s.wait = 0.02 + (this.pos.z < b.z + b.r ? 1 - s.o : s.o) * 1.5
      if (s.wait > 0) s.wait = Math.max(0, s.wait - dt)
      if (s.wait === 0 && (s.k !== 1 || s.v)) {
        s.v += ((1 - s.k) * 17 - s.v * 6.4) * dt
        s.k += s.v * dt
        if (this.still || (Math.abs(1 - s.k) < 1e-3 && Math.abs(s.v) < 1e-3)) [s.k, s.v] = [1, 0]
      }
      s.m.visible = s.k > 0.001 && this.cam.position.distanceTo(s.home) < 75
      const step = Math.hypot(this.pos.x - s.home.x, this.pos.z - s.home.z)
      const press = 0.09 * smooth(1.3, 0.3, step)
      s.m.position.set(s.home.x, s.home.y - (1 - s.k) * 13 - press + (this.still ? 0 : Math.sin(this.t * 0.7 + s.home.z) * 0.025), s.home.z)
      s.m.rotation.x = (1 - s.k) * 0.5
    }
    if (!this.still) for (const q of this.drifters) {
      q.m.position.y = q.y + Math.sin(this.t * 0.22 + q.s) * 0.5
      q.m.rotation.y += dt * 0.012
    }
    if (draw) this.renderer.render(this.scene, this.cam)
  }

  /** If this machine cannot keep up, draw fewer pixels rather than fewer frames. */
  private watch(real: number) {
    if (this.t < 2.5 || real > 0.4) return
    this.count++
    this.slow += real
    if (this.count < 45) return
    const avg = this.slow / this.count
    this.count = this.slow = 0
    if (avg > 0.024 && this.quality > 0.75) {
      this.quality = Math.max(0.75, this.quality * 0.8)
      this.renderer.setPixelRatio(this.quality)
      this.resize()
    }
  }

  private resize = () => {
    const w = this.host.clientWidth || innerWidth
    const h = this.host.clientHeight || innerHeight
    this.portrait = w / h < 0.85
    for (const p of this.places) p.stand.copy(this.portrait ? p.tall : p.wide)
    this.renderer.setSize(w, h)
    this.cam.aspect = w / h
    this.cam.fov = this.portrait ? 56 : 42
    this.cam.updateProjectionMatrix()
    this.u.uPx.value = (h * this.quality) / Math.tan((this.cam.fov * Math.PI) / 360)
  }

  dispose() {
    this.dead = true
    this.abort.abort()
    cancelAnimationFrame(this.raf)
    this.audio.pause()
    this.audio.removeAttribute('src')
    removeEventListener('resize', this.resize)
    removeEventListener('keydown', this.keydown)
    removeEventListener('keyup', this.keyup)
    removeEventListener('blur', this.release)
    document.removeEventListener('visibilitychange', this.hush)
    this.suraj?.dispose()
    this.kai?.dispose()
    this.scene.traverse((o) => {
      const m = o as T.Mesh
      if (m.geometry && m.geometry !== PINE_GEO) m.geometry.dispose()
      for (const x of [m.material].flat()) if (x) {
        for (const v of Object.values((x as T.ShaderMaterial).uniforms ?? {})) if ((v?.value as T.Texture)?.isTexture) v.value.dispose()
        ;(x as T.MeshBasicMaterial).map?.dispose()
        x.dispose()
      }
    })
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}

const PINE_GEO = pine()

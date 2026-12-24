// Suraj (HairSample_Male) and Kai (AvatarSample_B), rigged VRoid samples. He is flesh, she is light.
// Poses are given as hand and foot positions in metres from the hips (x = his left, y = up, z = forward).
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt))
const q1 = new T.Quaternion(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V()
const tint = (m, c, shade, o = {}) => { m.color?.set(c); m.shadeColorFactor?.set(shade); for (const k in o) k === 'emissive' || k === 'parametricRimColorFactor' ? m[k]?.set(o[k]) : m[k] = o[k]; m.needsUpdate = true }

class Actor {
  constructor(vrm, light) {
    this.vrm = vrm; this.light = light; this.root = new T.Group(); this.f = vrm.meta.metaVersion === '0' ? -1 : 1; VRMUtils.rotateVRM0(vrm); this.root.add(vrm.scene)
    this.b = (n) => vrm.humanoid.getNormalizedBoneNode(n); vrm.scene.updateMatrixWorld(true); vrm.scene.position.y = -this.b('hips').getWorldPosition(a1).y + .10
    this.look = new T.Object3D(); this.root.add(this.look); vrm.lookAt.target = this.look; this.mats = []
    this.root.traverse((o) => { o.frustumCulled = false; if (o.isMesh) for (const m of [].concat(o.material)) if (!m.isOutline) { this.mats.push(m); this.paint(m) } else if (light) m.outlineColorFactor?.set('#5fd8d6') })
    this.p = { yaw: 0, pitch: 0, roll: 0, lean: 0, tilt: 0, hL: V(.1, .16, .3), hR: V(-.1, .16, .3), fL: V(.1, -.42, .4), fR: V(-.1, -.42, .4), curlL: .3, curlR: .3, happy: 0, sad: 0, angry: 0, relaxed: 0, Surprised: 0, ex: 0, ey: 0 }
    this.next = 2; this.shut = 0; this.q = {}; for (const k in this.p) this.q[k] = this.p[k].isVector3 ? V() : 0 // speed of every joint, so limbs overshoot and settle like something with weight
    this.joints = [...(vrm.springBoneManager?.joints ?? [])].map((j) => { j.settings = { ...j.settings }; return [j, j.settings.gravityPower, !/hair/i.test(j.bone.name)] })
  }
  paint(m) {
    const n = m.name, L = this.light, rim = { parametricRimFresnelPowerFactor: 3.2, parametricRimLiftFactor: .02, parametricRimColorFactor: L ? '#d8fffb' : '#6fc4e4', rimLightingMixFactor: 0 }
    m.matcapFactor?.set(0) // the sample ships with a warm reflection that fights the moonlight
    if (L) {
      // her own colours, moonlit, with a glow along every edge
      tint(m, /SKIN/i.test(n) ? '#fff0ea' : '#ffffff', /SKIN/i.test(n) ? '#c9a9c4' : '#8ea6dc', { ...rim, emissive: /Iris|High/i.test(n) ? '#2a5a66' : '#0d2230' })
    } else if (/SKIN/i.test(n)) tint(m, '#d9ab8c', '#8f6472', rim)
    else if (/Iris/i.test(n)) tint(m, '#c98a5c', '#8a5a48')
    else if (/HAIR/i.test(n)) tint(m, '#c9d2e6', '#6f7fa8', rim)
    else if (/Tops/i.test(n)) tint(m, '#54808f', '#24465f', rim)
    else if (/Bottoms/i.test(n)) tint(m, '#9fb4dc', '#4c608c', { ...rim, parametricRimColorFactor: '#17324c' })
    else if (/Shoes/i.test(n)) tint(m, '#ffffff', '#8fb0c8', rim)
  }
  // two bone reach: works from where the bones actually are, so it does not care which way the rig faces
  reach(up, lo, end, target, pole) {
    const U = this.b(up), L = this.b(lo), E = this.b(end), A = L.position.length(), B = E.position.length(), s = U.getWorldPosition(a1), t = this.root.localToWorld(a2.copy(target)).sub(s), d = Math.min(t.length(), A + B - .002); t.normalize()
    const k = this.root.localToWorld(a3.copy(pole)).sub(this.root.getWorldPosition(a4)); k.addScaledVector(t, -k.dot(t)).normalize()
    const c = (A * A + d * d - B * B) / (2 * A * d), an = Math.acos(T.MathUtils.clamp(c, -1, 1)), dir = a4.copy(t).multiplyScalar(Math.cos(an)).addScaledVector(k, Math.sin(an)), elbow = a5.copy(s).addScaledVector(dir, A), end2 = t.multiplyScalar(d).add(s)
    const aim = (bone, child, to) => { bone.parent.getWorldQuaternion(q1).invert(); bone.quaternion.setFromUnitVectors(child.position.clone().normalize(), to.applyQuaternion(q1).normalize()); bone.updateMatrixWorld(true) }
    aim(U, L, dir.clone()); aim(L, E, end2.sub(elbow))
  }
  rot(n, x, y, z) { const b = this.b(n); if (b) b.rotation.set(x * this.f, y, z * this.f) }
  update(dt, t, g, still) { // g is where everything should be; p follows with weight
    const p = this.p, q = this.q, h = Math.min(dt, .033), w = (g.speed || 7) * 1.25, k2 = w * w, c = w * 1.25
    for (const k in g) if (p[k]?.isVector3) { for (const a of ['x', 'y', 'z']) { q[k][a] += ((g[k][a] - p[k][a]) * k2 - q[k][a] * c) * h; p[k][a] += q[k][a] * h } } else if (['yaw', 'pitch', 'roll', 'lean', 'tilt'].includes(k)) { q[k] += ((g[k] - p[k]) * 60 - q[k] * 10.5) * h; p[k] += q[k] * h } else if (k in p) p[k] = damp(p[k], g[k], 7, dt)
    const br = still ? 0 : Math.sin(t * 1.5) * .012, i = this.vrm.expressionManager
    this.rot('spine', p.lean * .5, 0, p.tilt * .5); this.rot('chest', p.lean * .5 + br, p.yaw * .12, p.tilt * .5); this.rot('neck', p.pitch * .4, p.yaw * .38, p.roll * .4); this.rot('head', p.pitch * .6 - br, p.yaw * .5, p.roll * .6)
    this.root.updateMatrixWorld(true)
    this.reach('leftUpperLeg', 'leftLowerLeg', 'leftFoot', p.fL, g.kneel ? V(.05, .1, 1) : V(.12, 1, .9)); this.reach('rightUpperLeg', 'rightLowerLeg', 'rightFoot', p.fR, g.kneel ? V(-.05, .1, 1) : V(-.12, 1, .9)); this.rot('leftFoot', .15, 0, 0); this.rot('rightFoot', .15, 0, 0)
    this.reach('leftUpperArm', 'leftLowerArm', 'leftHand', p.hL, V(.5, -1, -.45)); this.reach('rightUpperArm', 'rightLowerArm', 'rightHand', p.hR, V(-.5, -1, -.45))
    for (const [s, q, c, pt] of [['left', -1, p.curlL, g.point === 'L'], ['right', 1, p.curlR, g.point === 'R']]) for (const [fi, w] of [['Index', 0], ['Middle', .06], ['Ring', .12], ['Little', .18]]) for (const j of ['Proximal', 'Intermediate', 'Distal']) this.rot(s + fi + j, 0, 0, q * (pt ? (fi === 'Index' ? .04 : 1.35) : c + w))
    if (t > this.next) this.next = t + 1.8 + Math.random() * 3.6; this.shut = damp(this.shut, this.next - t < .11 ? 1 : 0, 34, dt)
    const m = (g.talk || 0) * (1 - p.happy * .55), o = .5 + .5 * Math.sin(t * 13); i.setValue('aa', m * (.28 + .42 * o)); i.setValue('ih', m * .35 * (1 - o)); i.setValue('oh', m * .3 * (.5 + .5 * Math.sin(t * 7.3)))
    i.setValue('blink', this.shut * (1 - p.happy * .4)); for (const k of ['happy', 'sad', 'angry', 'relaxed', 'Surprised']) i.setValue(k, p[k])
    this.look.position.set(Math.sin(p.yaw + p.ex) * 3, .62 - Math.sin(p.pitch - p.ey) * 3, Math.cos(p.yaw + p.ex) * 3)
    // wind for the hair; when he falls the air comes from below
    // she is weightless: her hair and dress only drift. His are caught by the fall
    for (const [j, gp, dress] of this.joints) { j.settings.gravityDir.set((-1 - .5 * Math.sin(t * 2.3)) * (this.light ? .5 : 1), dress ? -1.6 : this.light ? -.7 : g.air ? 2.6 * g.air : -.55, .2).normalize(); j.settings.gravityPower = still ? gp : gp + .10 + .07 * Math.sin(t * 1.9) + (this.light ? 0 : g.air || 0) * .28 }
    this.vrm.update(Math.min(dt, .033))
  }
}

export default async function actors() {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(12, 1, .1, 200); r.setClearColor(0, 0)
  const L = new GLTFLoader(); L.register((p) => new VRMLoaderPlugin(p))
  const get = async (n) => (await L.parseAsync(await new Response((await fetch(`/aibro/models/${n}.bin`)).body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), '')).userData.vrm, add = (a) => { scene.add(a.root); return a }
  const [his, hers] = await Promise.all(['suraj', 'kai'].map(get)), me = add(new Actor(his, false)), ai = add(new Actor(hers, true)); ai.root.scale.setScalar(.92)
  const key = new T.DirectionalLight('#cfeaff', 2.0), amb = new T.AmbientLight('#7fa8d8', .9), glow = new T.PointLight('#8ffcf0', 0, 2.6, 1.3), screen = new T.PointLight('#bff4ff', .5, .9, 1.6); scene.add(key, amb, glow); key.position.set(3, 4, 5)
  const lap = new T.Group(), metal = new T.MeshLambertMaterial({ color: '#a9bdca' }), base = new T.Mesh(new T.BoxGeometry(.33, .012, .22), metal), lid = new T.Group(), shell = new T.Mesh(new T.BoxGeometry(.33, .21, .008), metal), face = new T.Mesh(new T.PlaneGeometry(.31, .19), new T.MeshBasicMaterial({ color: '#d5fffa' })), mark = new T.Mesh(new T.PlaneGeometry(.014, .06), new T.MeshBasicMaterial({ color: '#f2fffd' }))
  shell.position.y = .105; face.position.set(0, .105, -.005); face.rotation.y = Math.PI; mark.position.set(0, .105, .0046); lid.add(shell, face, mark); lid.position.set(0, .006, .11); lid.rotation.x = .42; lap.add(base, lid, screen); screen.position.set(0, .14, -.02); lap.position.set(0, .105, .33); me.root.add(lap)
  let w0 = 0; const tmp = document.createElement('canvas')
  return {
    me, ai, lap,
    // draws one of the two into the 2D scene; S is pixels per metre
    draw(g, who, { W, H, D, S, d, alpha = 1 }) {
      if (w0 !== W * 1e4 + H) { w0 = W * 1e4 + H; r.setPixelRatio(Math.min(D, 1.75)); r.setSize(W, H, false) }
      cam.aspect = W / H; cam.position.set(0, 0, H / S / 2 / Math.tan(cam.fov * Math.PI / 360)); cam.far = 200; cam.updateProjectionMatrix()
      me.root.visible = who === me; ai.root.visible = who === ai; const n = 1 - d
      key.color.set('#bfe0ff').lerp(new T.Color('#ffffff'), d); key.intensity = 1.5 + d * 1.5; amb.color.set('#6f9cd6').lerp(new T.Color('#e6f6ff'), d); amb.intensity = .8 + d * .7
      if (who === ai) { key.color.lerp(new T.Color('#d8f0ff'), d); amb.color.lerp(new T.Color('#d8ecff'), d); key.intensity *= 1 - d * .55; amb.intensity *= 1 - d * .35; for (const m of ai.mats) m.emissiveIntensity = 1 - d * .85 }
      glow.position.copy(ai.root.position).add(a1.set(-.25, .5, .5)); glow.intensity = who === me ? n * (.55 + (who.boost || 0)) : 0; screen.intensity = who === me ? .16 * n : 0
      r.render(scene, cam); g.globalAlpha = alpha
      if (who === ai) { // she is only light: her edges dissolve below the knees
        const k = r.getPixelRatio(), x = (ai.root.position.x * S + W / 2 - S * .9) * k, y = (H / 2 - ai.root.position.y * S - S * 1.15) * k, w = S * 1.8 * k, h = S * 2.1 * k; tmp.width = w; tmp.height = h
        const c = tmp.getContext('2d'); c.drawImage(r.domElement, -x, -y); c.globalCompositeOperation = 'destination-out'; const l = c.createLinearGradient(0, S * 1.2 * k, 0, S * 1.72 * k); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,.92)'); c.fillStyle = l; c.fillRect(0, 0, w, h); g.drawImage(tmp, x / k, y / k, w / k, h / k)
      } else g.drawImage(r.domElement, 0, 0, W, H)
      g.globalAlpha = 1
    },
  }
}

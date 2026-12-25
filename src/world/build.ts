import * as T from 'three'
import { BOARD, COMMON, EARTH, FLOWERS, GRASS, INK, LETTERS, PINE, SKY } from './shaders'

/** Seeded, so the place is the same place every time you visit. */
export const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a: number, b: number, x: number) => {
  x = clamp((x - a) / (b - a))
  return x * x * (3 - 2 * x)
}
/** Artwork is authored in screen colours, so skip three's linear conversion. */
export const ink = (hex: string) => new T.Color().setStyle(hex, T.LinearSRGBColorSpace)

export type Shared = Record<string, T.IUniform>

const make = (s: { vert: string; frag: string }, u: Shared, more: T.ShaderMaterialParameters = {}, own: Shared = {}) =>
  new T.ShaderMaterial({ vertexShader: COMMON + s.vert, fragmentShader: COMMON + s.frag, uniforms: { ...u, ...own }, ...more })

export const materials = (u: Shared) => ({
  sky: make(SKY, u, { side: T.BackSide, depthWrite: false }),
  grass: make(GRASS, u, { side: T.DoubleSide }),
  earth: make(EARTH, u),
  pine: make(PINE, u, { side: T.DoubleSide }),
  flowers: make(FLOWERS, u, { transparent: true, depthWrite: false }),
})
export type Materials = ReturnType<typeof materials>

/** How far the ragged edge of a clod reaches in a given direction. */
export const edge = (r: number, a: number, seed: number) =>
  r * (1 + 0.05 * Math.sin(a * 3 + seed) + 0.035 * Math.sin(a * 7 + seed * 2.3) + 0.02 * Math.sin(a * 17 + seed * 5))

/** The gentle lie of the land on top of one. */
export const mound = (x: number, z: number, r: number, seed: number) => {
  const q = clamp(1 - (x * x + z * z) / (r * r))
  return (0.2 * Math.sin(x * 0.52 + seed) + 0.17 * Math.cos(z * 0.6 + seed * 1.7) + 0.25) * Math.sqrt(q)
}

/** One piece of the hill: turf on top, torn earth tapering away underneath. */
export function clod(r: number, depth: number, seed: number, seg = 84, top = 9, body = 15) {
  const pos: number[] = []
  const flag: number[] = []
  const idx: number[] = []
  const add = (x: number, y: number, z: number, t: number) => {
    pos.push(x, y, z)
    flag.push(t)
  }
  for (let i = 0; i <= top + body; i++) {
    const under = i > top
    const k = under ? (i - top) / body : i / top
    for (let j = 0; j <= seg; j++) {
      const a = ((j % seg) / seg) * Math.PI * 2
      const R = edge(r, a, seed)
      const x = Math.cos(a)
      const z = Math.sin(a)
      if (!under) add(x * R * k, mound(x * R * k, z * R * k, r, seed), z * R * k, 1)
      else {
        // ribs of harder earth hang lower, soft earth between them fell away
        const rib = Math.abs(Math.sin(a * 4.5 + seed) * 0.6 + Math.sin(a * 11 + seed * 3 + k * 2) * 0.4)
        const w = Math.pow(1 - k, 0.62 + rib * 0.35) * (1 - 0.13 * rib * Math.sin(k * Math.PI)) + 0.012 * Math.sin(a * 23 + k * 19)
        const lump = Math.sin(k * 21 + a * 6 + seed) * 0.018 * r
        add(x * (R * w + lump * (1 - k)), -k * depth * (0.8 + 0.35 * (1 - rib)) - 0.02, z * (R * w + lump * (1 - k)), k < 0.02 ? 0.6 : 0)
      }
    }
  }
  const row = seg + 1
  for (let i = 0; i < top + body; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * row + j
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('aTop', new T.Float32BufferAttribute(flag, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** One tapered blade, bent in the shader. Instances are shuffled, so drawing
 *  only the first n of them thins a field evenly: that is the level of detail. */
const blade = (() => {
  const p: number[] = []
  const i: number[] = []
  for (const y of [0, 0.36, 0.7]) p.push(-1, y, 0, 1, y, 0)
  p.push(0, 1, 0)
  for (const a of [0, 2]) i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  i.push(4, 5, 6)
  return { p: new Float32Array(p), i }
})()

export function turf(r: number, seed: number, n: number, mat: T.Material, tall = 1) {
  const at = new Float32Array(n * 3)
  const how = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) {
    const s = seed * 1000 + i
    const a = rnd(s) * Math.PI * 2
    // a ring of longer grass spills over the torn edge
    const rim = i % 7 === 0
    const k = rim ? 0.955 + rnd(s + 0.3) * 0.05 : Math.sqrt(rnd(s + 0.3)) * 0.97
    const R = edge(r, a, seed) * k
    const x = Math.cos(a) * R
    const z = Math.sin(a) * R
    at.set([x, mound(x, z, r, seed) - 0.03, z], i * 3)
    how.set(
      rim
        ? [a, (0.36 + rnd(s + 0.7) * 0.34) * tall, 0.75 + rnd(s + 0.9) * 0.6, rnd(s + 0.5)]
        : [rnd(s + 0.1) * 6.283, (0.2 + rnd(s + 0.7) ** 2 * 0.42) * tall, 0.12 + rnd(s + 0.9) * 0.3, rnd(s + 0.5)],
      i * 4,
    )
  }
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(blade.p, 3))
  g.setIndex(blade.i)
  g.setAttribute('iPos', new T.InstancedBufferAttribute(at, 3))
  g.setAttribute('iP', new T.InstancedBufferAttribute(how, 4))
  g.instanceCount = n
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 0), r + 1)
  return new T.Mesh(g, mat)
}

/** Grass on a straight-edged step rather than a round clod. */
export function lawn(w: number, d: number, y: number, seed: number, mat: T.Material) {
  const mesh = turf(1, seed + 40, Math.round(w * d * 95), mat, 0.62)
  const at = mesh.geometry.getAttribute('iPos') as T.InstancedBufferAttribute
  for (let i = 0; i < at.count; i++) at.setXYZ(i, (rnd(seed + i * 1.1) - 0.5) * w, y - 0.03, (rnd(seed + i * 2.3) - 0.5) * d)
  mesh.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, y, 0), w)
  return mesh
}

/** A cut step of earth with a turf top and slightly uneven faces. */
export function terrace(w: number, h: number, d: number, seed: number) {
  const g = new T.BoxGeometry(w, h + 0.8, d, 22, 8, 8)
  const p = g.getAttribute('position')
  const n = g.getAttribute('normal')
  const top = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const face = n.getY(i) > 0.5
    top[i] = face ? 1 : 0
    // the same offset for the same point, so neighbouring faces stay joined
    const b = 0.05 * Math.sin(x * 5 + seed) * Math.cos(y * 4 + z * 3) + 0.03 * Math.sin(y * 9 + x * 7)
    p.setXYZ(i, x + (Math.abs(x) > w / 2 - 0.01 ? b * 1.6 : 0), y + (h - 0.8) / 2, z + (Math.abs(z) > d / 2 - 0.01 ? b : 0))
  }
  g.setAttribute('aTop', new T.BufferAttribute(top, 1))
  g.computeVertexNormals()
  return g
}

export function flowers(r: number, seed: number, n: number, mat: T.Material) {
  const p: number[] = []
  for (let i = 0; i < n; i++) {
    // they grow in loose drifts rather than evenly
    const c = i % 5
    const a = rnd(seed + c * 3.1) * 6.283 + (rnd(seed + i) - 0.5) * 1.1
    const k = clamp(0.35 + rnd(seed + c * 1.7) * 0.5 + (rnd(seed + i * 1.3) - 0.5) * 0.35, 0.1, 0.94) * r
    const x = Math.cos(a) * k
    const z = Math.sin(a) * k
    p.push(x, mound(x, z, r, seed) + 0.34 + rnd(i + seed) * 0.18, z)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  return new T.Points(g, mat)
}

/** A pine as stacked ragged skirts, lightest at the tips of its branches. */
export function pine() {
  const pos: number[] = []
  const e: number[] = []
  const idx: number[] = []
  const arms = 17
  const tiers = 13
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1)
    const y = 0.5 + k * 3.1
    const R = 0.98 * Math.pow(1 - k * 0.9, 0.92) * (0.88 + 0.24 * rnd(t * 5.3))
    const h = 0.5 - k * 0.06
    const o = pos.length / 3
    pos.push(0, y + h, 0)
    e.push(0.1)
    for (let j = 0; j <= arms * 2; j++) {
      const q = j % (arms * 2)
      const a = (q / (arms * 2)) * 6.283 + t * 0.7
      const out = q % 2 ? 0.66 : 0.8 + rnd(t * 31 + q) * 0.34
      pos.push(Math.cos(a) * R * out, y - (q % 2 ? -0.1 : 0.08 + rnd(q + t * 7) * 0.16), Math.sin(a) * R * out)
      e.push(q % 2 ? 0.15 : 1)
    }
    for (let j = 1; j <= arms * 2; j++) idx.push(o, o + j + 1, o + j)
  }
  const o = pos.length / 3
  for (let j = 0; j <= 6; j++) {
    const a = (j / 6) * 6.283
    pos.push(Math.cos(a) * 0.1, -0.3, Math.sin(a) * 0.1, Math.cos(a) * 0.07, 1, Math.sin(a) * 0.07)
    e.push(0, 0)
  }
  for (let j = 0; j < 6; j++) idx.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('aE', new T.Float32BufferAttribute(e, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export type Seg = [number[], number[]]
const prism = (() => {
  const g = new T.CylinderGeometry(0.5, 0.5, 1, 5, 1)
  g.translate(0, 0.5, 0)
  return g
})()

/** Line art that draws itself, segment after segment, as `k` goes 0 to 1. */
export function lines(segs: Seg[], u: Shared, width = 0.035, overlap = 5) {
  const n = segs.length
  const A = new Float32Array(n * 3)
  const B = new Float32Array(n * 3)
  const O = new Float32Array(n)
  segs.forEach(([a, b], i) => {
    A.set(a, i * 3)
    B.set(b, i * 3)
    O[i] = i / overlap
  })
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position', prism.getAttribute('position'))
  g.setIndex(prism.index)
  g.setAttribute('iA', new T.InstancedBufferAttribute(A, 3))
  g.setAttribute('iB', new T.InstancedBufferAttribute(B, 3))
  g.setAttribute('iO', new T.InstancedBufferAttribute(O, 1))
  g.instanceCount = n
  const m = make(INK, u, { transparent: true }, { uK: { value: 0 }, uW: { value: width }, uA: { value: 1 } })
  const mesh = new T.Mesh(g, m)
  mesh.frustumCulled = false
  return { mesh, grow: (k: number) => { m.uniforms.uK.value = k * ((n - 1) / overlap + 1) }, move: (fn: (A: Float32Array, B: Float32Array) => void) => {
    fn(A, B)
    g.attributes.iA.needsUpdate = g.attributes.iB.needsUpdate = true
  } }
}

/** A real screenshot, standing in the grass like a window. */
export function board(src: string, ratio: number, h: number, u: Shared, maxAniso: number) {
  const map = new T.TextureLoader().load(src)
  map.anisotropy = Math.min(8, maxAniso) // read at a slant most of the time
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  const m = make(BOARD, u, { side: T.DoubleSide, transparent: true }, { map: { value: map }, uOn: { value: 0 }, uNear: { value: 0 }, uRatio: { value: ratio } })
  const mesh = new T.Mesh(new T.PlaneGeometry(h * ratio, h), m)
  return { mesh, on: m.uniforms.uOn, near: m.uniforms.uNear }
}

export function letters(u: Shared, n: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.font = '600 46px "Sometype Mono", ui-monospace, monospace'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#fff'
  ;[...'surajkie{}();<>='].forEach((s, i) => g.fillText(s, (i % 4) * 64 + 32, Math.floor(i / 4) * 64 + 34))
  const map = new T.CanvasTexture(c)
  map.flipY = false
  const p = new Float32Array(n * 3).map((_, i) => rnd(i * 1.37))
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(p, 3))
  geo.setAttribute('aG', new T.BufferAttribute(new Float32Array(n).map((_, i) => i), 1))
  const mesh = new T.Points(geo, make(LETTERS, u, { transparent: true, depthWrite: false }, { map: { value: map } }))
  mesh.frustumCulled = false
  return mesh
}

/** Words painted on something in the world. */
export function label(text: string, sub: string, w: number) {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 110
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  const draw = () => {
    const g = c.getContext('2d')!
    g.clearRect(0, 0, 1024, 110)
    g.fillStyle = '#e8f8ff'
    g.textBaseline = 'alphabetic'
    let s = 68
    do g.font = `600 ${s}px "Bricolage Grotesque", system-ui, sans-serif`
    while (g.measureText(text).width > 840 && (s -= 4))
    g.fillText(text, 8, 76)
    g.font = '500 50px "Bricolage Grotesque", system-ui, sans-serif'
    g.textAlign = 'right'
    g.fillText(sub, 1016, 76)
    g.textAlign = 'left'
    t.needsUpdate = true
  }
  draw()
  document.fonts?.load('600 76px "Bricolage Grotesque"').then(draw, () => {})
  return new T.Mesh(new T.PlaneGeometry(w, (w * 110) / 1024), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }))
}

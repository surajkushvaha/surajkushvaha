import * as T from 'three'
import { clamp, label, lawn, lines, rnd, smooth, terrace, type Materials, type Seg, type Shared } from './build'
import { ROLES, type Exhibit } from './isles'

/**
 * What each project does, drawn in the air around its screen. These are the
 * same ideas the home page draws around the moon, given a depth to stand in.
 *
 * Local space: the screen is at the origin, z points at whoever is reading, and
 * `side` is the direction with room in it (away from where they stand).
 */
export type Piece = { root: T.Object3D; update: (k: number, t: number, dt: number) => void }

const glow = (c: string, a = 1) => new T.MeshBasicMaterial({ color: new T.Color(c), transparent: true, opacity: a, toneMapped: false })

function rect(x: number, y: number, z: number, w: number, h: number, l = 1): Seg[] {
  const out: Seg[] = []
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x + (i * w) / 2
    const cy = y + (j * h) / 2
    if (l < 1) {
      const d = Math.min(w, h) * l
      out.push([[cx, cy, z], [cx - i * d, cy, z]], [[cx, cy, z], [cx, cy - j * d, z]])
    }
  }
  if (l >= 1) {
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (i * w) / 2, y + (j * h) / 2, z])
    p.forEach((a, i) => out.push([a, p[(i + 1) % 4]]))
  }
  return out
}

const PIECES: Record<Exhibit, (u: Shared, side: number, mats: Materials) => Piece> = {
  // StreamMess: a wide camera and a tall one, framing the same scene at once
  studio(u, side) {
    const root = new T.Group()
    const wide = lines(rect(0, 0, 0.25, 6.1, 4, 0.2), u, 0.05)
    const tall = lines(rect(side * 2.1, 0.45, 0.7, 2.5, 4.45, 0.2), u, 0.05)
    const dot = new T.Mesh(new T.SphereGeometry(0.1, 16, 12), glow('#ff5d73'))
    dot.position.set(-2.8, 2.28, 0.25)
    root.add(wide.mesh, tall.mesh, dot)
    return { root, update(k, t) {
      wide.grow(smooth(0, 0.6, k))
      tall.grow(smooth(0.35, 1, k))
      tall.mesh.position.x = Math.sin(t * 0.5) * 0.12
      dot.scale.setScalar(smooth(0.6, 0.9, k) * (0.85 + 0.15 * Math.sin(t * 4)) + 1e-4)
    } }
  },

  // RevidGen: raw film runs over the top, the bad frames drop out of it
  film(_u, side) {
    const root = new T.Group()
    const n = 22
    const strip = new T.InstancedMesh(new T.BoxGeometry(0.78, 0.66, 0.02), glow('#0a1c40', 0.92), n)
    const face = new T.InstancedMesh(new T.PlaneGeometry(0.66, 0.4), glow('#ffffff'), n)
    const holes = new T.InstancedMesh(new T.PlaneGeometry(0.07, 0.05), glow('#d5ecff', 0.75), n * 8)
    for (const m of [strip, face, holes]) m.frustumCulled = false
    root.add(strip, face, holes)
    const path = new T.CatmullRomCurve3([[-3.1, -2.6, -3.4], [-3.3, 0.7, -1.9], [-1.5, 2.55, -0.9], [2.6, 2.35, -0.8], [4.6, 3.7, -1.6], [6.4, 6.4, -4]].map(([x, y, z]) => new T.Vector3(x * side, y, z)))
    const m = new T.Matrix4()
    const q = new T.Quaternion()
    const e = new T.Euler()
    const p = new T.Vector3()
    const d = new T.Vector3()
    const s = new T.Vector3()
    const c = new T.Color()
    const off = new T.Matrix4()
    return { root, update(k, t) {
      for (let i = 0; i < n; i++) {
        const v = ((i + t * 0.35) % n) / n
        path.getPointAt(v, p)
        path.getTangentAt(v, d)
        const bad = i % 5 === 2
        const fall = bad ? Math.max(0, v - 0.52) * n * 0.36 : 0
        p.y -= fall * fall * 2.1
        e.set(fall * 0.8, Math.atan2(-d.z, d.x * side) * 0.5, Math.atan2(d.y * side, Math.abs(d.x)) + fall * 1.3 * side)
        q.setFromEuler(e)
        s.setScalar(smooth(i / n - 0.1, i / n + 0.12, k * 1.1) * smooth(0, 0.05, v) * smooth(1, 0.93, v) * (bad ? smooth(2.6, 1.6, fall) : 1) + 1e-4)
        m.compose(p, q, s)
        strip.setMatrixAt(i, m)
        face.setMatrixAt(i, off.copy(m).multiply(T3.makeTranslation(0, 0, 0.013)))
        face.setColorAt(i, c.set(bad ? '#50628c' : '#d5ecff').multiplyScalar(bad ? 0.7 : 0.45 + 0.5 * smooth(0.5, 0.75, v) + 0.05 * Math.sin(t * 5 - i)))
        for (let h = 0; h < 8; h++) holes.setMatrixAt(i * 8 + h, off.copy(m).multiply(T3.makeTranslation(((h % 4) - 1.5) * 0.19, h < 4 ? 0.265 : -0.265, 0.013)))
      }
      strip.instanceMatrix.needsUpdate = face.instanceMatrix.needsUpdate = holes.instanceMatrix.needsUpdate = true
      if (face.instanceColor) face.instanceColor.needsUpdate = true
    } }
  },

  // ProjectArch: the plot is marked out, the house goes up, the lights come on
  house(u, side) {
    const root = new T.Group()
    const w = 4.2
    const d = 2.8
    const h = 1.9
    const r = 3.2
    const plot = lines(rect2(-0.8, -0.8, w + 0.8, d + 0.8, 0.02), u, 0.025, 2)
    const m = d / 2
    const E: Seg[] = [
      [[0, 0, d], [w, 0, d]], [[w, 0, d], [w, 0, 0]], [[w, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, d]],
      [[0, 0, d], [0, h, d]], [[w, 0, d], [w, h, d]], [[w, 0, 0], [w, h, 0]], [[0, 0, 0], [0, h, 0]],
      [[0, h, d], [w, h, d]], [[w, h, d], [w, h, 0]], [[w, h, 0], [0, h, 0]], [[0, h, 0], [0, h, d]],
      [[0, h, d], [0, r, m]], [[0, h, 0], [0, r, m]], [[w, h, d], [w, r, m]], [[w, h, 0], [w, r, m]], [[0, r, m], [w, r, m]],
      [[1.75, 0, d], [1.75, 1.35, d]], [[1.75, 1.35, d], [2.4, 1.35, d]], [[2.4, 1.35, d], [2.4, 0, d]],
      [[w / 2, 0, d], [w / 2, 0, d]], [[3.3, h, d], [3.3, h, d]],
    ].filter(([a, b]) => a.some((v, i) => v !== b[i])) as Seg[]
    const house = lines(E, u, 0.05, 3)
    const lit = glow('#c8fff2', 0)
    lit.side = T.DoubleSide
    const win = (x: number, z: number, ry: number) => {
      const p = new T.Mesh(new T.PlaneGeometry(0.85, 0.65), lit)
      p.position.set(x, 1.1, z)
      p.rotation.y = ry
      root.add(p)
    }
    win(0.85, d, 0)
    win(3.3, d, 0)
    win(w, 0.85, Math.PI / 2)
    win(w, 1.95, Math.PI / 2)
    win(0, 1.4, Math.PI / 2)
    root.add(plot.mesh, house.mesh)
    root.position.set(side > 0 ? -7.7 : 3.5, -2.4, -5.2)
    root.rotation.y = side * 0.3
    return { root, update(k) {
      plot.grow(smooth(0, 0.25, k))
      house.grow(smooth(0.15, 0.8, k))
      lit.opacity = smooth(0.85, 1, k) * 0.85
    } }
  },

  // Atelier: windows fly in from the dark and settle into a home
  windows(u, side) {
    const root = new T.Group()
    const at = [[-3.6, 1.9, -1.1, 2.3, 1.5], [3.7, 1.5, -0.8, 2.1, 1.7], [3.9, -0.55, -0.2, 1.9, 1.25], [-0.4, 2.75, -0.9, 2.6, 1.15], [1.9, 3.1, -1.9, 1.7, 1.2]]
    const panes = at.map(([x, y, z, w, h], i) => {
      const g = new T.Group()
      const l = lines([...rect(0, 0, 0, w, h), [[-w / 2, h / 2 - 0.22, 0], [w / 2, h / 2 - 0.22, 0]]], u, 0.028, 3)
      const back = new T.Mesh(new T.PlaneGeometry(w, h), glow('#0b1838', 0.62))
      back.position.z = -0.01
      const slab = new T.Mesh(new T.PlaneGeometry(w * 0.3, h - 0.42), glow('#7f9cd2', 0.3))
      slab.position.set(-w * 0.32, -0.1, 0)
      g.add(back, l.mesh, slab)
      root.add(g)
      return { g, l, to: new T.Vector3(x * side, y, z), i }
    })
    return { root, update(k, t) {
      for (const { g, l, to, i } of panes) {
        const a = smooth(i * 0.11, i * 0.11 + 0.5, k)
        const far = 1 - a
        g.position.set(to.x + side * far * (8 + i * 2), to.y + far * (5 - i) + Math.sin(t * 0.8 + i * 1.7) * 0.05, to.z - far * 9)
        g.rotation.set(far * 1.1, far * (i % 2 ? 2 : -2) - to.x * 0.05, far * 0.8)
        g.scale.setScalar(0.2 + a * 0.8)
        g.visible = a > 0.01
        l.grow(1)
      }
    } }
  },

  // RepoLens: a codebase as a constellation you could walk under
  graph(u, side) {
    const root = new T.Group()
    const n = 34
    const base = Array.from({ length: n }, (_, i) => {
      const a = i * 2.39996
      const r = 0.5 + Math.sqrt(i / n) * 4.3
      return new T.Vector3(Math.cos(a) * r * 1.15, Math.sin(a) * r * 0.78, (rnd(i + 4) - 0.5) * 2.2)
    })
    const size = base.map((_, i) => (i % 9 === 0 ? 0.13 : 0.045 + rnd(i) * 0.04))
    const links: [number, number][] = []
    for (let i = 1; i < n; i++) {
      const near = base.slice(0, i).map((p, j) => [p.distanceTo(base[i]) - (j % 9 === 0 ? 1.6 : 0), j]).sort((a, b) => a[0] - b[0])
      links.push([near[0][1], i])
      if (i % 4 === 0 && near[1]) links.push([near[1][1], i])
    }
    const art = lines(links.map(([a, b]) => [base[a].toArray(), base[b].toArray()]), u, 0.018, 4)
    const nodes = new T.InstancedMesh(new T.SphereGeometry(1, 14, 10), glow('#ffffff'), n)
    nodes.frustumCulled = false
    base.forEach((_, i) => nodes.setColorAt(i, new T.Color(i % 9 === 0 ? '#8ffcf0' : i % 4 === 1 ? '#8fb4ff' : '#e4f8ff')))
    root.add(art.mesh, nodes)
    root.position.set(0, 1.35, -3)
    const m = new T.Matrix4()
    return { root, update(k, t) {
      root.rotation.set(Math.sin(t * 0.17) * 0.06, Math.sin(t * 0.12) * 0.3, t * 0.02 * side)
      art.grow(smooth(0.05, 0.95, k))
      base.forEach((p, i) => {
        const s = size[i] * smooth(0, 0.06, k) * smooth(i / n - 0.12, i / n + 0.08, k * 1.08) + 1e-4
        nodes.setMatrixAt(i, m.makeScale(s, s, s).setPosition(p))
      })
      nodes.instanceMatrix.needsUpdate = true
    } }
  },

  // Disk Analyzer: the treemap spills out of the screen. Bigger folder, bigger block
  treemap(u) {
    const root = new T.Group()
    const cells: [number, number, number, number][] = []
    const cut = (x: number, z: number, w: number, d: number, v: number[]) => {
      if (v.length === 1) return void cells.push([x, z, w, d])
      const sum = v.reduce((a, b) => a + b, 0)
      let i = 0
      let s = 0
      while (i < v.length - 1 && s + v[i] <= sum / 2) s += v[i++]
      if (!i) s = v[i++]
      const q = s / sum
      if (w > d) {
        cut(x, z, w * q, d, v.slice(0, i))
        cut(x + w * q, z, w * (1 - q), d, v.slice(i))
      } else {
        cut(x, z, w, d * q, v.slice(0, i))
        cut(x, z + d * q, w, d * (1 - q), v.slice(i))
      }
    }
    const v = [34, 21, 13, 11, 8, 8, 5, 5, 3, 3, 2, 2, 1.5, 1]
    cut(0, 0, 5, 2.1, v)
    const tint = ['#e2b86a', '#7f9fd6', '#d98a86', '#8fd0b0', '#c9a3dc', '#7fc4dc']
    const blocks = cells.map(([x, z, w, d], i) => {
      const h = 0.24 + Math.sqrt(v[i]) * 0.12
      const [a, c] = [w / 2 - 0.05, d / 2 - 0.05]
      const g = new T.BoxGeometry(a * 2, h, c * 2)
      g.translate(0, h / 2, 0)
      const b = new T.Group()
      const at = [[-a, -c], [a, -c], [a, c], [-a, c]]
      const edges = lines(at.flatMap(([px, pz], j): Seg[] => {
        const [qx, qz] = at[(j + 1) % 4]
        return [[[px, 0, pz], [px, h, pz]], [[px, h, pz], [qx, h, qz]]]
      }), u, 0.022)
      edges.grow(1)
      b.add(new T.Mesh(g, glow(tint[i % 6], 0.62)), edges.mesh)
      b.position.set(x + w / 2, 0, z + d / 2)
      root.add(b)
      return b
    })
    root.position.set(-2.5, -2.5, 0.7)
    return { root, update(k, t) {
      blocks.forEach((b, i) => {
        const a = smooth(i * 0.05, i * 0.05 + 0.35, k)
        b.scale.y = a * (1 + 0.012 * Math.sin(t * 1.3 + i)) + 1e-3
        b.visible = a > 0.01
      })
    } }
  },

  // Asite: four titles, same chair
  steps(u, side, mats) {
    const root = new T.Group()
    const rows = ROLES.map(([role, year], i) => {
      const g = new T.Group()
      const h = 1.15 + i * 0.82
      const b = new T.Mesh(terrace(4.8, h, 1.6, i), mats.earth)
      const l = label(role, year, 4.3)
      l.position.set(0, h - 0.33, 0.94)
      g.add(b, lawn(4.7, 1.5, h, i, mats.grass), l)
      g.position.set(side * i * 0.55, 0, 1.6 - i * 1.5)
      root.add(g)
      return { g, h }
    })
    const c = (x: number, y: number, z: number) => [x, y, z]
    const s = 0.42
    const chair = lines([
      [c(-s, 0, s), c(-s, 0.85, s)], [c(s, 0, s), c(s, 0.85, s)], [c(-s, 0, -s), c(-s, 1.95, -s * 1.15)], [c(s, 0, -s), c(s, 1.95, -s * 1.15)],
      [c(-s, 0.85, s), c(s, 0.85, s)], [c(s, 0.85, s), c(s, 0.85, -s)], [c(s, 0.85, -s), c(-s, 0.85, -s)], [c(-s, 0.85, -s), c(-s, 0.85, s)],
      [c(-s, 1.95, -s * 1.15), c(s, 1.95, -s * 1.15)], [c(-s, 1.5, -s * 1.08), c(s, 1.5, -s * 1.08)],
    ], u, 0.05, 3)
    chair.mesh.position.set(side * 3 * 0.55, rows[3].h, 1.6 - 4.5)
    chair.mesh.rotation.y = side * -0.35
    root.add(chair.mesh)
    root.position.y = -2.4
    return { root, update(k) {
      rows.forEach(({ g, h }, i) => (g.position.y = -(h + 0.6) * (1 - smooth(i * 0.16, i * 0.16 + 0.4, k))))
      chair.grow(clamp((k - 0.75) * 4))
    } }
  },
}

const T3 = new T.Matrix4()
function rect2(x0: number, z0: number, x1: number, z1: number, y: number): Seg[] {
  const p = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]
  const out: Seg[] = []
  p.forEach((a, i) => {
    const b = p[(i + 1) % 4]
    for (let j = 0; j < 9; j++) out.push([a.map((v, q) => v + (b[q] - v) * (j / 9)), a.map((v, q) => v + (b[q] - v) * ((j + 0.55) / 9))])
  })
  return out
}

export const exhibit = (e: Exhibit, u: Shared, side: number, mats: Materials) => PIECES[e](u, side, mats)

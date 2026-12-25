// the ground they sit on: the top of a grassy hill, in moonlight. It comes apart in clods
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const NIGHT = { far: ['#0f4150', '#14505c', '#0c3645'], near: ['#0c3a46', '#1a5f69', '#2a8580', '#124b57', '#1f7072', '#79d6c4'], flower: '#cfe4ff', hill: [[6, 24, 40], [15, 66, 78], [44, 134, 130], [136, 226, 206]], deep: 'rgba(6,24,42,' }
const DAWN = { far: ['#7fc2bf', '#93d0c8', '#6db5b6'], near: ['#2f8c8b', '#4aa89c', '#6cc4b0', '#3b9a92', '#58b5a5', '#d6f7e8'], flower: '#ffffff', hill: [[34, 112, 124], [58, 152, 148], [112, 200, 180], [226, 252, 240]], deep: 'rgba(40,96,126,' }
// the hill is flat where they sit and rolls away on both sides
export const hill = (dx) => { const a = Math.max(0, Math.abs(dx) - 120); return Math.min(70, a * a / 9000) + Math.sin(dx * .013) * Math.min(5, a * .03) }
// one blade: a leaf, pointed at the root and at the tip, so it never looks cut
const tuft = (g, x, y, h, b, c, w) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + 2); g.bezierCurveTo(x - w * 1.5, y - h * .25, x - w * .7, y - h * .6, x + b, y - h); g.bezierCurveTo(x + w * 1.1, y - h * .55, x + w * 1.5, y - h * .25, x, y + 2); g.fill() }
// grass in two depths. back: tall and dim, behind them. front: short where they sit, longer away from them
export function blades(g, cx, y, half, t, still, dawn, al, P, back = false) {
  const p = dawn ? DAWN : NIGHT, m = back ? p.far : p.near, N = Math.min(back ? 420 : 560, half * (back ? .6 : .8)), gust = still ? 0 : Math.max(0, Math.sin(t * .45)) * 9
  for (let i = 0; i < N; i++) {
    const s = i + (back ? 3000 : 60), u = rnd(s) * 2 - 1, x = cx + u * half, root = i / N * (back ? 16 : 30 * cl(Math.abs(u) * 2.6, .2)), a = Math.abs(x - cx) / half, h = (back ? 20 + rnd(s + 1000) ** 2 * 46 : 8 + rnd(s + 1000) ** 2 * 34) * (.55 + Math.min(1, a * 1.7) * .75) + (back ? 0 : root * .35), k = h / 40
    const w = still ? 0 : (Math.sin(t * 1.7 - x * .011) * 6 + Math.sin(t * 3.1 + i) * 1.6 - gust * (.6 + .4 * Math.sin(x * .02 - t * 2))) * k, near = back ? 0 : Math.exp(-((x - P.x) ** 2 + (y - P.y) ** 2) / 9000), push = near * (x < P.x ? -26 : 26)
    g.globalAlpha = al; tuft(g, x, y + hill(x - cx) + 3 + root, h, (-6 - rnd(s + 2000) * 9) * k + w + push, m[i % m.length], back ? 1.9 : 2.1)
    if (!back && i % 37 === 0 && a > .3) { const X = x - 8 * k + w + push, Y = y + hill(x - cx) + 1 + root - h; g.fillStyle = p.flower; g.globalAlpha = al * .95; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(X + Math.cos(j * 1.257) * 2.7, Y + Math.sin(j * 1.257) * 2.7, 2.1, 0, 7); g.fill() } }
  }
  if (!back) for (let i = 0; i < 16; i++) { // fireflies at night, seeds in the morning
    const T = still ? i * 7 : t, x = cx + (rnd(i + 7000) * 2 - 1) * half + Math.sin(T * .5 + i * 2) * 34, Y = y - 14 - rnd(i + 7100) * 130 + Math.sin(T * .8 + i) * 16, on = .25 + .75 * Math.max(0, Math.sin(T * 1.4 + i * 1.9)); g.globalAlpha = al * on * (dawn ? .8 : .22); g.fillStyle = dawn ? '#ffffff' : '#a8ffe0'; g.beginPath(); g.arc(x, Y, dawn ? 1.8 : 7, 0, 7); g.fill(); if (!dawn) { g.globalAlpha = al * on; g.fillStyle = '#eafff6'; g.beginPath(); g.arc(x, Y, 1.7, 0, 7); g.fill() } }
  g.globalAlpha = 1
}
const PAD = 46
// earth does not break along a ruler: every edge is pushed about by the same field, so neighbours still fit together
const warp = ([x, y], z) => [x + z * (6 * Math.sin(y * .07 + x * .031) + 2.6 * Math.sin(y * .19 - x * .13 + 1) + 1.1 * Math.sin(y * .47 + x * .37)), y + z * (4.5 * Math.sin(x * .06 - y * .04 + 2) + 2.2 * Math.sin(x * .17 + y * .11) + 1 * Math.sin(x * .43 - y * .31 + 4))]
// clods of every size: cells around scattered points, wider than tall because we look across the ground
function cells(full, h, sz) {
  const FLAT = 1.6, seeds = [], cols = Math.ceil(full / sz) + 1, rows = Math.ceil(h / sz * FLAT) + 1
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = r * 50 + c; const x = (c + (r % 2) * .5 + (rnd(i) - .5) * .85) * sz, y = (r + .5 + (rnd(i + 50) - .5) * .8) * sz; if (rnd(i + 900) > .16 && x > -50 && x < full + 50 && y < h * FLAT + 50) seeds.push([x, y]) }
  return seeds.map(([sx, sy], n) => {
    let q = [[-60, 0], [full + 60, 0], [full + 60, h * FLAT + 60], [-60, h * FLAT + 60]].map((v) => [...v, -1]) // each corner remembers which neighbour the edge after it belongs to
    seeds.forEach(([ox, oy], m) => { if (m === n || Math.hypot(ox - sx, oy - sy) > sz * 5) return
      const nx = ox - sx, ny = oy - sy, k = (ox * ox + oy * oy - sx * sx - sy * sy) / 2, side = (v) => v[0] * nx + v[1] * ny - k, cut = []
      q.forEach((v, i) => { const w = q[(i + 1) % q.length], a = side(v), b = side(w), t = a / (a - b), at = [v[0] + (w[0] - v[0]) * t, v[1] + (w[1] - v[1]) * t]; if (a <= 0) { cut.push(v); if (b > 0) cut.push([...at, m]) } else if (b <= 0) cut.push([...at, v[2]]) }); q = cut })
    const pts = []; q.forEach((v, i) => { const w = q[(i + 1) % q.length], k = Math.max(1, Math.round(Math.hypot(w[0] - v[0], (w[1] - v[1]) / FLAT) / 6)); for (let j = 0; j < k; j++) pts.push(warp([v[0] + (w[0] - v[0]) * j / k, (v[1] + (w[1] - v[1]) * j / k) / FLAT], sz / 110)) })
    return { pts, cx: sx, cy: sy / FLAT, near: q.map((v) => v[2]).filter((m) => m >= 0) }
  })
}
export default function rock(full, depth, D, dawn) {
  const P = dawn ? DAWN : NIGHT
  const cv = document.createElement('canvas'); cv.width = full * D; cv.height = (depth * 1.2 + PAD) * D
  const g = cv.getContext('2d'); g.scale(D, D)
  // colour of the grass from deep shade (0) to a moonlit tip (3)
  const tone = (v) => { const k = Math.min(2, Math.floor(cl(v, 0, 3))), f = cl(v, 0, 3) - k; return `rgb(${P.hill[k].map((a, i) => Math.round(a + (P.hill[k + 1][i] - a) * f))})` }
  const top = (x) => PAD + hill(x - full / 2), G = g.createLinearGradient(0, PAD, 0, PAD + depth); G.addColorStop(0, tone(1.3)); G.addColorStop(1, tone(0)); g.fillStyle = G
  g.beginPath(); g.moveTo(0, depth * 2); for (let x = 0; x <= full; x += 12) g.lineTo(x, top(x) - 1); g.lineTo(full, depth * 2); g.fill()
  // the crest itself is uneven grass, never an edge
  for (let i = 0; i < full / 1.6; i++) { const x = rnd(i + 2e5) * full, d = rnd(i + 3e5); tuft(g, x, top(x) + 2 + d * 14, 9 + rnd(i + 4e5) ** 2 * 22, -3 - rnd(i + 5e5) * 9, tone(1 + rnd(i + 6e5) * .75), 1.7) }
  // rows of grass from the crest down to us: small and bright far away, tall and dark up close, in soft patches of light
  const patch = (x, y) => Math.sin(x * .006 + y * .021) * .5 + Math.sin(x * .017 - y * .013 + 2) * .3 + Math.sin(x * .041 + y * .03) * .2
  for (let r = 0; r < 20; r++) { const k = r / 19, sp = 3.2 + k * 3.4, n = full / sp
    for (let i = 0; i < n; i++) { const s = r * 1000 + i, x = (i + rnd(s)) * sp, y = top(x) + 5 + k ** 1.15 * depth * .98 + (rnd(s + 3e4) - .5) * 16, h = (10 + k * 44) * (.6 + rnd(s + 5e4) * .75), side = 1 - Math.abs(x / full - .5) * .9
      tuft(g, x, y + h * .35, h, (-5 - rnd(s + 7e4) * 11) * (.5 + k), tone((1.95 - k * 1.75) * side + patch(x, y) * .55 * (1 - k * .5) + (rnd(s + 9e4) > .93 ? .8 * (1 - k * .6) : (rnd(s + 9e4) - .5) * .35)), 1.5 + k * 1.7) }
    // small flowers, in drifts
    for (let i = 0; i < full / 70; i++) { const s = r * 77 + i + 400, x = rnd(s) * full, y = top(x) + k * depth * .9; if (patch(x * 1.7, y) < .18 || Math.abs(x - full / 2) < 40) continue; const z = 1.1 + k * 1.7; g.fillStyle = P.flower; g.globalAlpha = .85 - k * .45; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + Math.cos(j * 1.257) * z * 1.25, y + Math.sin(j * 1.257) * z, z, 0, 7); g.fill() } g.globalAlpha = 1 } }
  const sz = cl(full / 15, 62, 240), clods = cells(full, depth * 1.2 + PAD, sz)
  clods.forEach((s, id) => {
    s.id = id; s.d = cl((s.cy - PAD) / depth) // d: 0 at the crest, 1 at our feet
    // let: how far you scroll before it breaks off, from the near edge back to the crest
    Object.assign(s, { let: (1 - s.d) * .42 + rnd(id + 5) * .2, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, wait: 0, t: 0, out: false, home: true, art: null })
  })
  // nothing breaks off while the clod under it still holds
  for (const s of [...clods].sort((a, b) => b.cy - a.cy)) { const u = s.near.map((m) => clods[m]).filter((o) => o.cy > s.cy + sz * .25).sort((a, b) => Math.abs(a.cx - s.cx) - Math.abs(b.cx - s.cx))[0]; if (u) s.let = Math.max(s.let, u.let + .008) }
  // and nothing hangs in the air once everything around it is gone
  clods.map((s) => Math.max(...s.near.map((m) => clods[m].let)) + .02).forEach((m, i) => { clods[i].let = Math.min(clods[i].let, m) })
  // one clod on its own: a rounded lump of earth with roots, the turf on top, and grass hanging over the torn edge
  function paint(s) {
    const pts = s.pts.map(([x, y]) => [x - s.cx, y - s.cy]), skin = pts.map(([x, y]) => [x, Math.max(y, top(x + s.cx) - s.cy + 5)]), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
    const thick = sz * (.3 + rnd(s.id + 300) * .3), L = Math.min(...xs) - 26, T = Math.min(...ys) - 34, w = Math.max(...xs) + 26 - L, h = Math.max(...ys) + thick + 34 - T
    const o = document.createElement('canvas'); o.width = Math.ceil(w * D); o.height = Math.ceil(h * D); const c = o.getContext('2d'); c.scale(D, D); c.translate(-L, -T)
    const line = (q) => { c.beginPath(); q.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath() }, low = Math.max(...skin.map((p) => p[1])), mid = skin.reduce((a, p) => a + p[0], 0) / skin.length
    c.lineCap = 'round'; c.strokeStyle = tone(.35)
    if (low - Math.min(...skin.map((p) => p[1])) > sz * .3) for (let i = 0; i < 6; i++) { const x = mid + (rnd(s.id * 9 + i) - .5) * w * .26, y = low + thick * .35, l = thick * .5 + 5 + rnd(s.id * 7 + i) * 15, b = (rnd(s.id * 5 + i) - .5) * 22; c.globalAlpha = .75; c.lineWidth = .7 + rnd(s.id + i) * .9; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + b * .2, y + l * .7, x + b, y + l); c.stroke() }
    c.globalAlpha = 1
    const N = Math.ceil(thick / .6); for (let j = N; j; j--) { const k = j / N, e = 1 - k ** 2.6 * .62; c.fillStyle = tone(.62 * (1 - k) ** 1.5); line(skin.map(([x, y], i) => [mid + (x - mid) * e + Math.sin(y * .22 + s.id) * k * 3, y + (low - y) * k * .25 + k * thick])); c.fill() }
    c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 46; i++) { const r = .7 + rnd(s.id * 31 + i) ** 3 * 3.6; c.globalAlpha = .5; c.fillStyle = tone(rnd(s.id * 17 + i) > .5 ? 1.05 : .05); c.beginPath(); c.ellipse(mid + (rnd(s.id * 13 + i) - .5) * w, low - thick * .5 + rnd(s.id * 11 + i) * thick * 1.6, r * 1.3, r, i, 0, 7); c.fill() } c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1
    c.save(); line(pts); c.clip(); c.drawImage(cv, 0, 0, cv.width, cv.height, -s.cx, -s.cy, full, cv.height / D); c.restore()
    const lit = (1.75 - s.d * 1.35) * (1 - Math.abs(s.cx / full - .5) * .9)
    pts.forEach(([x, y], i) => { if (y + s.cy < top(x + s.cx) + 6 || x + s.cx < 0 || x + s.cx > full) return; for (let j = 0; j < 2; j++) { const k = rnd(s.id * 97 + i * 2 + j), under = y > 0; tuft(c, x + (k - .5) * 7, y + (under ? 3 + k * 5 : 5), (7 + k * 13) * (.7 + s.d * .6), -3 - k * 8 + (x < mid ? -2 : 3), tone(lit + (k - .5) * .7), 1.5 + s.d) } })
    return { o, L, T, w, h }
  }
  // what is left of the hill. only the clod that leaves or comes back is redrawn, never the whole thing
  const left = document.createElement('canvas'); left.width = cv.width; left.height = cv.height; const l = left.getContext('2d')
  const edge = (s) => { l.beginPath(); s.pts.forEach(([x, y], i) => { const n = Math.hypot(x - s.cx, y - s.cy) || 1; l[i ? 'lineTo' : 'moveTo'](x + (x - s.cx) / n * .8, y + (y - s.cy) / n * .8) }); l.closePath() }
  const cut = (s) => { l.save(); l.scale(D, D); edge(s); if (s.home) { l.clip(); l.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, full, cv.height / D) } else { l.globalCompositeOperation = 'destination-out'; l.fill() } l.restore() }
  l.drawImage(cv, 0, 0)
  let fresh = true, next = 0
  // k: 0 whole, 1 gone, on to 2 as you leave the place behind and the last of it fades. crack: seconds since the underside started to let go.
  // scrolling only decides which clods have let go. from there gravity has them, whether you keep scrolling or not; scroll back and they are drawn home
  return (c, x, y0, k, crack, H, dt, still) => {
    const ox = x - full / 2, oy = y0 - PAD, al = cl((2 - k) / .7), put = (s) => { s.art ??= paint(s); c.drawImage(s.art.o, s.art.L, s.art.T, s.art.w, s.art.h) }
    if (next < clods.length) { const s = clods[next++]; s.art ??= paint(s) } // one a frame, so nothing stutters when the ground goes
    for (const s of clods) {
      const out = k > s.let || (s.d > .22 && rnd(s.id + 30) > .34 && crack > rnd(s.id + 44) * 2.4), floor = H + 260 - oy - s.cy, was = s.home // floor: just under the screen
      if (out && !s.out) { s.wait = (1 - s.d) * .2 + rnd(s.id + 91) * .16; s.t = 0; if (s.home) { s.vx = (s.cx / full - .5) * 150 + (rnd(s.id + 11) - .5) * 70; s.vy = 0; s.w = (rnd(s.id + 60) - .5) * 2.6 } }
      s.out = out
      if (fresh || still || !al) { s.home = !out; s.x = s.a = s.vx = s.vy = s.w = 0; s.y = out ? floor : 0; s.t = 9 } // arriving mid-page, or no motion wanted: it is simply gone or there
      else if (out) { if ((s.wait -= dt) <= 0) { s.home = false; s.t += dt; s.vy += 2.1 * H * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt; if (s.y > floor) { s.y = floor; s.vx = s.vy = s.w = 0 } } }
      else if (!s.home) { // a critically damped spring, so it arrives without a bounce
        for (const [q, v] of [['x', 'vx'], ['y', 'vy'], ['a', 'w']]) { s[v] += (-49 * s[q] - 14 * s[v]) * dt; s[q] += s[v] * dt }
        if (Math.abs(s.y) < .5 && Math.abs(s.x) < .5 && Math.abs(s.a) < .004) { s.home = true; s.x = s.y = s.a = s.vx = s.vy = s.w = 0 }
      }
      if (s.home !== was) cut(s)
    }
    fresh = false; if (!al) return
    c.save(); c.globalAlpha = al
    const whole = clods.every((s) => s.home)
    if (oy < H && clods.some((s) => s.home)) {
      c.save(); c.translate(ox, oy)
      if (!whole) { // the earth shows under every clod that has lost a neighbour
        for (const s of clods) if (s.home && s.near.some((m) => !clods[m].home)) { c.translate(s.cx, s.cy); put(s); c.translate(-s.cx, -s.cy) }
      }
      c.drawImage(whole ? cv : left, 0, 0, cv.width, cv.height, 0, 0, full, cv.height / D); c.restore()
    }
    for (const s of clods) {
      if (s.home) continue; const X = ox + s.cx + s.x, Y = oy + s.cy + s.y
      if (s.out && s.t < 1.3) for (let i = 0; i < 7; i++) { const r = rnd(s.id * 23 + i), q = rnd(s.id * 29 + i), z = 1.2 + r * r * 5, t = s.t; c.globalAlpha = al * (1 - t / 1.3); c.fillStyle = tone(.1 + q * .6); c.beginPath(); c.ellipse(ox + s.cx + (q - .5) * sz + (r - .5) * 150 * t, oy + s.cy + 14 + r * 30 * t + H * (.75 + q * .5) * t * t, z * 1.25, z, r * 6 + t * 5, 0, 7); c.fill() } // dirt shaken loose
      c.globalAlpha = al; if (Y > H + sz * .8 || Y < -200) continue; c.save(); c.translate(X, Y); c.rotate(s.a); put(s); c.restore()
    }
    c.restore()
  }
}

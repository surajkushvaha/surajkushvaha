// the ground they sit on: the top of a grassy hill, in moonlight. It comes apart in clods
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const NIGHT = { far: ['#0f4150', '#14505c', '#0c3645'], near: ['#0c3a46', '#1a5f69', '#2a8580', '#124b57', '#1f7072', '#79d6c4'], flower: '#cfe4ff', hill: [[6, 24, 40], [15, 66, 78], [44, 134, 130], [136, 226, 206]], edge: 'rgba(190,245,235,.5)', deep: 'rgba(6,24,42,' }
const DAWN = { far: ['#7fc2bf', '#93d0c8', '#6db5b6'], near: ['#2f8c8b', '#4aa89c', '#6cc4b0', '#3b9a92', '#58b5a5', '#d6f7e8'], flower: '#ffffff', hill: [[34, 112, 124], [58, 152, 148], [112, 200, 180], [226, 252, 240]], edge: 'rgba(255,255,255,.85)', deep: 'rgba(40,96,126,' }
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
const COLS = 13, ROWS = 7, PAD = 46
export default function rock(full, depth, D, dawn) {
  const P = dawn ? DAWN : NIGHT, V = []
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const k = r / ROWS, hw = full / 2 * (1 - k * .06), i = r * 20 + c, edge = c === 0 || c === COLS
    V.push([full / 2 + (c / COLS * 2 - 1) * hw + (rnd(i) - .5) * full * (edge ? .05 : .045), PAD + hill((c / COLS * 2 - 1) * hw) + (r ? k * depth * (r === ROWS ? .82 + rnd(i + 9) * .3 : 1) + (rnd(i + 50) - .5) * depth * .07 : 0)])
  }
  const cv = document.createElement('canvas'); cv.width = full * D; cv.height = (depth * 1.2 + PAD) * D
  const g = cv.getContext('2d'); g.scale(D, D)
  // colour of the grass from deep shade (0) to a moonlit tip (3)
  const tone = (v) => { const k = Math.min(2, Math.floor(cl(v, 0, 3))), f = cl(v, 0, 3) - k; return `rgb(${P.hill[k].map((a, i) => Math.round(a + (P.hill[k + 1][i] - a) * f))})` }
  const shards = []
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const a = V[r * (COLS + 1) + c], b = V[r * (COLS + 1) + c + 1], e = V[(r + 1) * (COLS + 1) + c + 1], f = V[(r + 1) * (COLS + 1) + c], id = r * COLS + c, q = [a, b, e, f]
    const cx = (a[0] + b[0] + e[0] + f[0]) / 4 + (rnd(id + 70) - .5) * 24, cy = (a[1] + b[1] + e[1] + f[1]) / 4 + (rnd(id + 80) - .5) * 14
    shards.push({ q, cx, cy, r, id })
  }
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
  const path = (c, s) => { s.q.forEach((p, i) => { const dx = p[0] - s.cx, dy = p[1] - s.cy, l = Math.hypot(dx, dy) || 1, top = s.r === 0 && i < 2; const X = dx + dx / l * .8, Y = top ? -s.cy : dy + dy / l * .8; c[i ? 'lineTo' : 'moveTo'](X, Y) }); c.closePath() }
  // k: 0 whole, 1 gone. crack: seconds since the underside started to let go
  const soil = [tone(0), tone(.55)] // the earth under each clod
  return (c, x, top, k, crack, H) => {
    const ox = x - full / 2, oy = top - PAD, img = () => c.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, full, cv.height / D)
    if (k <= 0 && crack <= 0) { c.save(); c.translate(ox, oy); img(); c.restore(); return }
    const free = (s) => s.r > 1 && rnd(s.id + 30) > .34 ? Math.max(0, crack - rnd(s.id + 44) * 2.4) : 0, gone = shards.map((s) => { const u = cl((k - (1 - s.r / ROWS) * .42 - rnd(s.id + 5) * .26) / .32); return u + free(s) })
    c.save(); c.translate(ox, oy); c.beginPath(); shards.forEach((s, i) => { if (!gone[i]) { c.translate(s.cx, s.cy); path(c, s); c.translate(-s.cx, -s.cy) } }); c.clip(); img(); c.restore()
    shards.forEach((s, i) => { if (!gone[i]) return; const t = free(s), u = gone[i] - t + t * .5, y = (gone[i] - t) ** 2 * H * 1.15 + 750 * t * t; if (oy + s.cy + y > H + 200) return; c.save(); c.translate(ox + s.cx + (rnd(s.id + 11) - .5) * u * 240, oy + s.cy + y); c.rotate((rnd(s.id + 60) - .5) * u * 2.6); if (s.r) for (let j = 5; j; j--) { c.save(); c.translate(0, j * 5); c.fillStyle = j > 3 ? soil[0] : soil[1]; c.beginPath(); path(c, s); c.fill(); c.restore() } c.beginPath(); path(c, s); c.save(); c.clip(); c.translate(-s.cx, -s.cy); img(); c.restore(); c.strokeStyle = P.edge; c.globalAlpha = .45; c.lineWidth = 1; if (s.r) c.stroke(); c.restore() })
  }
}

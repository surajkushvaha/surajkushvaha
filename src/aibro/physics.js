// the small amount of real physics the scene needs: bodies on springs, and loose bits under gravity
export const G = 1500 // px per second squared
export class Body { // offset from where the scene wants it, in px, plus a tilt
  x = 0; y = 0; r = 0; vx = 0; vy = 0; vr = 0
  step(dt, k, c, tx = 0, ty = 0) { this.vx += ((tx - this.x) * k - this.vx * c) * dt; this.vy += ((ty - this.y) * k - this.vy * c) * dt; this.vr += ((this.vx * .0007 - this.r) * k - this.vr * c) * dt; this.x += this.vx * dt; this.y += this.vy * dt; this.r += this.vr * dt }
  kick(vx, vy, vr = 0) { this.vx += vx; this.vy += vy; this.vr += vr }
}
const bits = []
export function burst(x, y, n, chars, colour, power = 340) { for (let i = 0; i < n && bits.length < 90; i++) { const a = -Math.PI * (.12 + Math.random() * .76), p = power * (.4 + Math.random() * .8); bits.push({ x, y, vx: Math.cos(a) * p, vy: Math.sin(a) * p, r: Math.random() * 6, vr: (Math.random() - .5) * 14, s: 9 + Math.random() * 8, c: chars[i % chars.length], colour, t: 0 }) } }
// thrown so that it lands on (tx, ty) after T seconds
export function lob(x, y, tx, ty, T, c, colour, s, done) { bits.push({ x, y, vx: (tx - x) / T, vy: (ty - y) / T - G * T / 2, r: 0, vr: 0, s, c, colour, t: 0, T, done }) }
export function drawBits(g, dt, H) {
  g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; b.y += b.vy * dt + G * dt * dt / 2; b.vy += G * dt; if (!b.T) b.vx *= 1 - .8 * dt; b.x += b.vx * dt; b.r += b.vr * dt
    if (b.T ? b.t >= b.T : b.t > 1.6 || b.y > H + 40) { bits.splice(i, 1); b.done?.(b.x, b.y); continue }
    g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = b.T ? 1 : 1 - (b.t / 1.6) ** 2; g.fillStyle = b.colour; g.font = `600 ${b.s}px "Sometype Mono", monospace`; g.fillText(b.c, 0, 0); g.restore() }
}

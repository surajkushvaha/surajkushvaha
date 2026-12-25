import commits from './commits.js'
import PART from './lines.js'
import makeSky from './sky.js'
import skies, { tone, star } from './skies.js'
import makeRock, { blades } from './rock.js'
import makeActors from './actors.js'
import { Body, burst, lob, drawBits } from './physics.js'
import { Vector3 } from 'three'

// the acting in act() is written against the first recording; `cue` maps any newer recording onto that clock, line by line
const { intro: INTRO, bridge: BRIDGE, end: END } = PART
const CUE = { intro: [0, 3.9, 9.4, 12.9, 14.6, 18.1, 21.4, 23.8, 26.1, 33.1], bridge: [0, 4.96, 8.48, 12.58, 14, 15.52, 19.28], end: [33.22, 39.3, 42, 44, 46, 49, 51, 53, 56] }
const cue = (k) => { const L = PART[k], t = el.currentTime, i = Math.max(0, L.findLastIndex((l) => t >= l[1])), b = L[i + 1]?.[1] ?? L[i][2]; return mix(CUE[k][i], CUE[k][i + 1], cl((t - L[i][1]) / (b - L[i][1]))) }

const $ = (s) => document.querySelector(s), cv = $('#c'), g = cv.getContext('2d')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

// ---------- one player, one voice at a time
const el = new Audio(); let ac, an, wet, buf, amp = 0, on = false, track = null, onDone = null, talker = null, beat = 0, word = -1, said01 = 0
const capS = $('#capS'), capA = $('#capA'), live = $('#live')
function wire() { if (ac) return; ac = new AudioContext(); an = ac.createAnalyser(); an.fftSize = 512; buf = new Uint8Array(512); ac.createMediaElementSource(el).connect(an); an.connect(ac.destination)
  wet = ac.createGain(); wet.gain.value = 0; an.connect(wet); for (const [s, v] of [[.021, .5], [.083, .32], [.151, .2]]) { const d = ac.createDelay(), g = ac.createGain(); d.delayTime.value = s; g.gain.value = v; wet.connect(d).connect(g).connect(ac.destination) } }
function play(src, lines, from = 0, done) {
  stop(); track = { lines, end: lines.at(-1)[2], cur: -1 }; onDone = done
  const mine = track, url = `/aibro/audio/${src}.mp3`; if (!el.src.endsWith(url)) el.src = url
  const start = () => { if (track !== mine) return; el.currentTime = from; el.play().catch(() => {}) }
  el.readyState > 0 ? start() : el.addEventListener('loadedmetadata', start, { once: true })
}
function stop() { telling = null; wall = ''; el.pause(); track = null; onDone = null; talker = null; capS.classList.remove('on'); capA.classList.remove('on') }
function captions() {
  talker = null; if (!track) return
  const t = el.currentTime, i = track.lines.findIndex((l) => t >= l[1] && t < l[2])
  if (i !== track.cur) {
    track.cur = i; word = -1; capS.classList.toggle('on', track.lines[i]?.[0] === 'S'); capA.classList.toggle('on', track.lines[i]?.[0] === 'A')
    if (i >= 0) { const c = track.lines[i][0] === 'S' ? capS : capA; c.innerHTML = ''; for (const w of track.lines[i][3].split(' ')) { const e = document.createElement('i'); e.textContent = w + ' '; c.append(e) } live.textContent = track.lines[i][3] }
  }
  if (i >= 0) {
    const [w, a, b] = track.lines[i], k = (t - a) / (b - a) * 1.18, c = w === 'S' ? capS : capA, n = c.children.length
    talker = w; said01 = cl((t - a) / (b - a)); const at = Math.floor(k * n); if (at !== word && at < n) { word = at; beat++ } // one beat per word drives the hands
    for (let j = 0; j < n; j++) c.children[j].style.opacity = k * n > j + .25 ? 1 : 0
  }
  if (t >= track.end - .04 || el.ended) { const d = onDone; stop(); d?.() }
}
let phase = 'gate' // gate, intro, bridge
const leave = () => { phase = 'gate'; document.body.classList.remove('on') }
const sndBtn = $('#snd'), sound = (v) => { on = v; sndBtn.textContent = v ? 'Sound on' : 'Sound off'; sndBtn.setAttribute('aria-pressed', v); if (v) { if (!ac) for (const k in PART) fetch(`audio/${k}.mp3`); wire(); ac.resume() } else { stop(); leave() } }
$('#go').onclick = () => {
  sound(true); phase = 'intro'; document.body.classList.add('on')
  play('intro', INTRO, 0, () => { phase = 'bridge'; play('bridge', BRIDGE, 0, () => { still ? falls[0].scrollIntoView() : drift2(falls[0]) }) })
}
sndBtn.onclick = () => on ? sound(false) : scrollY < innerHeight * .4 ? $('#go').click() : sound(true)
document.addEventListener('visibilitychange', () => { if (track) document.hidden ? el.pause() : el.play().catch(() => {}); else if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 4000 && here) wink('wall3') })
// the fall plays like a film: when a conversation ends, drift on to the next one, unless you have taken over the scroll
let hop = 0, touched = -9; for (const k of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(k, () => { touched = now; cancelAnimationFrame(hop) }, { passive: true })
function drift2(e) { if (still || !on || !e || now - touched < 4) return; const a = scrollY, b = e.offsetTop + (e.id === 'end' ? 0 : 0), t0 = performance.now(), T = e.id === 'end' ? 5200 : 2600; const go = (t) => { const k = cl((t - t0) / T); scrollTo({ top: a + (b - a) * (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), behavior: 'instant' }); if (k < 1) hop = requestAnimationFrame(go) }; hop = requestAnimationFrame(go) }
// whoever is in the middle of the screen once scrolling settles gets to talk. Leave early and it plays again when you return
const said = new Set(), falls = [...document.querySelectorAll('.fall')], stops = [...falls, $('#end')]
let here = null, rest = 0, telling = null, wall = '', rush = 0, wasY = 0, idle = 0, away = 0
// now and then they notice they are on a web page. Each of these happens once per visit
const broke = new Set(), wink = (k, then) => { if (!on || track || phase !== 'gate' || broke.has(k)) return false; broke.add(k); wall = k; play(k, PART[k], 0, then); wall = k; return true }
function director(dt, y) {
  const mid = y + innerHeight / 2, e = stops.findLast((s) => mid >= s.offsetTop) ?? null
  if (e !== here) { here = e; rest = 0; if (telling) stop() }
  if (phase !== 'gate' && y > innerHeight * .8) { if (track) stop(); leave() }
  rest = Math.abs(vel) < 260 ? rest + dt : 0
  rush = Math.abs(vel) > 2800 ? rush + (y !== wasY) * dt : 0; wasY = y; // one jump is not a fast scroll
  if (rush > .25 && e && y < $('#end').offsetTop - innerHeight) wink('wall5')
  idle = track || now - Math.max(touched, ptr.t ?? 0) < 1 ? 0 : idle + dt; if (idle > 14 && e && said.has(e)) wink('wall1')
  if (!on || !e || telling === e || said.has(e) || rest < .3 || wall) return
  const k = e.id === 'end' ? 'end' : e.dataset.part
  play(k, PART[k], 0, () => { said.add(e); if (k === 'end') return
    const next = () => setTimeout(() => { if (!track && here === e) drift2(stops[stops.indexOf(e) + 1]) }, 900), w = broke.has('wall2') ? 'wall4' : Math.random() < .5 ? 'wall2' : 'wall4'
    if (said.size < 2 || Math.random() < .4 || !wink(w, next)) next() }); telling = e
}

// where each project's scene is in its script. It follows the voice; with the sound off it plays on its own clock
const shots = falls.map(() => 0), clock = falls.map(() => 0), cam = { z: 1, x: 0 }
function direct(dt) {
  falls.forEach((e, i) => { const L = PART[e.dataset.part]; if (still || said.has(e)) clock[i] = 1e3; else if (telling === e) clock[i] = el.currentTime; else if (here !== e) clock[i] = on ? 0 : clock[i]; else if (!on && rest > .3) clock[i] += dt
    const k = L.findLastIndex((l) => clock[i] >= l[1]), c = k < 0 ? 0 : k + cl((clock[i] - L[k][1]) / (L[k][2] - L[k][1])); shots[i] = still ? c : damp(shots[i], c, 9, dt) })
  const l = telling && track?.lines[track.cur], z = { soft: 1.13, down: 1.12, think: 1.12, tease: 1.07, annoyed: 1.09, laugh: 1.05 }[l?.[4]] ?? 1 // quiet lines pull the camera in, explaining lets it out
  cam.z = damp(cam.z, still ? 1 : z, 1.8, dt); cam.x = damp(cam.x, still || !l ? 0 : l[0] === 'S' ? .07 : -.07, 1.8, dt)
}

// ---------- stage
let W, H, D, phone, now = 0
const rain = Array.from({ length: 150 }, (_, i) => ({ x: rnd(i), y: rnd(i + 400), z: .25 + rnd(i + 800) ** 2, c: commits[i % commits.length].replace(/\s/g, '')[i % 9] || '{', r: rnd(i + 77) * 6 }))
function size() { D = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; phone = W < 760; cv.width = W * D; cv.height = H * D }
addEventListener('resize', size); size()
const ptr = { x: 0, y: 0 }; addEventListener('pointermove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = now })
// touch them and they answer; touch the sky and a star falls
const jolt = { S: 0, A: 0 }, B = { S: new Body(), A: new Body(), lap: new Body() }, stars = []; let pokes = 0, spot = null
const who = (x, y) => { if (!spot) return null; const { px, qx, py, S } = spot, inY = y > py - S * .95 && y < py + S * .35; return inY && Math.abs(x - px) < S * .3 ? 'S' : inY && Math.abs(x - qx) < S * .3 ? 'A' : null }
addEventListener('click', (e) => { if (e.target.closest('a,button,form')) return; const w = who(e.clientX, e.clientY)
  if (!w) { stars.push({ x: e.clientX, y: e.clientY, t: now }); if (stars.length > 8) stars.shift(); return }
  jolt[w] = 1; const c = w === 'S' ? spot.px : spot.qx, dir = e.clientX < c ? 1 : -1; if (!still) { B[w].kick(dir * 420, -360, dir * 2.2); burst(e.clientX, e.clientY, 12, '{};<>/=', w === 'S' ? '#bfe6ff' : '#c9fff6') }
  if (on && !track) { const n = w === 'S' ? ['poke1', 'poke3'] : ['poke2', 'poke4']; play(n[pokes++ % 2], PART[n[(pokes - 1) % 2]]) } })
const paintSky = makeSky($('#sky'))
const st = {}
let cast = null, castIn = 0; makeActors().then((c) => { cast = c })
const v = (x, y, z) => new Vector3(x, y, z)
let slab, slabDawn // the rock is painted once per size, not per frame
const build = () => { const full = W * (phone ? 1.12 : 1.46), dp = H * (phone ? .34 : .4); slab = makeRock(full, dp, D, false); slabDawn = makeRock(full, dp, D, true) }
build(); document.fonts.ready.then(build); let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(build, 120) })
const damp = (a, b, l, dt) => mix(a, b, 1 - Math.exp(-l * dt))
// what the two of them do with each line. yaw is relative to the body: + is toward his left
function act(it, bt, et, back, air, dt, px, py, qx, S) {
  const { me, ai, lap } = cast, sT = talker === 'S', aT = talker === 'A', n = still ? 0 : now, sw = (k, a = .05) => Math.sin(n * 1.3 + k) * a, tap = still ? 0 : Math.sin(n * 19) * .008
  const met = (it > 23.6 && it < 33.2) || (bt > 5 && bt < 8.4) || et > 0, notice = it > 21.6 && it < 23.6, tired = it > 14.4 && it < 21.4, fed = (it > 9.4 && it < 12.9) || (bt > 4.96 && bt < 6.8), hi = it > 23.8 && it < 26.1, point = it > 26.3 && it < 29.8, hmm = it > 29.8 && it < 33.2, sad = bt > 8.4, stuck = it >= 0 && it < 9.4
  const vx = cl((ptr.x - px) / W, -1, 1) * .35, vy = cl((ptr.y - py + S * .7) / H, -1, 1) * .22, amps = (x) => (x ? cl(amp * 1.5) : 0)
  // Suraj
  const g = { yaw: 0, pitch: .34, roll: 0, lean: .10, tilt: 0, hL: v(.10, .20 + tap, .26), hR: v(-.10, .20 - tap, .26), fL: v(.11, -.41, .40 + sw(0)), fR: v(-.11, -.42, .38 + sw(2)), curlL: .45, curlR: .45, happy: 0, sad: 0, angry: 0, relaxed: 0, Surprised: 0, ex: 0, ey: 0, talk: amps(sT), air }
  if (it < 0 && bt < 0) Object.assign(g, { pitch: .16, yaw: .25, relaxed: .25 }) // idle: half at the screen, half at his friend
  if (stuck) g.angry = .35; if (aT && !met && !sad) Object.assign(g, { yaw: .62, pitch: .06 })
  if (fed) Object.assign(g, { yaw: .7, pitch: -.03, roll: -.1, angry: .45, hL: v(.40 + sw(0, .05) * 1, .50 + (still ? 0 : Math.sin(n * 10) * .035), .30), curlL: .12, lean: 0 })
  if (tired) Object.assign(g, { yaw: .72, pitch: .02, roll: .14, sad: .45, lean: .04 }); if (notice) Object.assign(g, { yaw: .1, pitch: 0, Surprised: .35 })
  if (met) Object.assign(g, { yaw: -.32 + vx, pitch: vy - .02, ex: vx * .5, ey: -vy, lean: 0, happy: hi || point || et > 0 || back > .8 ? .55 : 0, relaxed: .2 })
  if (hi) Object.assign(g, { hR: v(-.36 + (still ? 0 : Math.sin(n * 9) * .07), .74, .20), curlR: .04, roll: .08, tilt: .05 })
  if (point) Object.assign(g, { hL: v(.47, .44, .24), point: 'L', roll: -.07 }); if (hmm) Object.assign(g, { pitch: .16, yaw: -.05, roll: .12, sad: .4, happy: 0 })
  if (sad) Object.assign(g, { yaw: bt > 12.5 ? .7 : -.1, pitch: bt > 12.5 ? .04 : .46, roll: .06, sad: .55, lean: .13, hL: v(.13, .13, .36), hR: v(-.13, .13, .36) })
  if (air > .25) Object.assign(g, { yaw: aT ? .75 : .45, pitch: -.05, hL: v(.46, .50 + sw(1, .07), .16), hR: v(-.50, .56 + sw(3, .07), .10), fL: v(.16, -.36 + sw(2, .06), .44), fR: v(-.15, -.55 + sw(4, .08), .22), curlL: .1, curlR: .1, Surprised: .3, happy: .25, angry: 0, speed: 4 })
  if (back > .85 && et < 0) Object.assign(g, { yaw: -.32 + vx, pitch: vy, happy: .5 })
  // his body answers what he is saying, and changes its mind halfway through the line
  const mood = track?.lines[track.cur]?.[4], free = !track && (it < 0 && bt < 0), seen = free && ptr.t > now - 3, u = said01, late = u > .5, wob = (f, a) => (still ? 0 : Math.sin(n * f) * a)
  if (mood && sT) Object.assign(g, { Surprised: 0, happy: 0, speed: 8 }, {
    shrug: late ? { hL: v(.24, .10, .32), hR: v(-.24, .10, .32), pitch: .22, yaw: .2, sad: .45, lean: .16 } : { hL: v(.46, .40, .28), hR: v(-.46, .40, .28), roll: .22, yaw: .55, pitch: -.06, sad: .3 },
    down: late ? { hR: v(-.05, .55, .19), hL: v(.10, .10, .30), pitch: .34, roll: -.1, sad: .7, lean: .22, curlR: .1 } : { pitch: .3, yaw: .35, sad: .6, hL: v(.16, .06, .34), hR: v(-.16, .06, .34), lean: .16 },
    annoyed: late ? { yaw: .8, pitch: -.1, angry: .65, hL: v(.44, .72 + wob(13, .05), .20), hR: v(-.44, .70 + wob(12, .05), .20), curlL: .05, curlR: .05, lean: -.1 } : { yaw: .85, pitch: -.02, angry: .6, hL: v(.48, .46 + wob(15, .05), .30), point: 'L', lean: .1 },
    laugh: { happy: .95, pitch: -.16 + wob(15, .05), roll: .12, yaw: .4, tilt: wob(15, .05), lean: -.12, hR: v(-.05, .22 + wob(15, .02), .20), hL: v(.36, .18, .30) },
    soft: { yaw: .72, pitch: late ? .16 : .02, relaxed: .5, happy: .4, hR: v(.02, .32, .19), hL: v(.24, .12, .3) },
    hello: { yaw: -.3 + vx, pitch: vy, happy: .75, hR: v(-.40 + wob(10, .10), .76, .2), curlR: .04, tilt: .06 },
    peek: { yaw: late ? .7 : -.25 + vx, pitch: vy, Surprised: .35, lean: .18, hL: v(.16, .62, .24), hR: v(-.40, .36, .30), curlL: .05 },
  }[mood])
  // and he listens with it too
  if (mood && aT) Object.assign(g, { tease: { yaw: .8, roll: late ? -.16 : .1, angry: late ? .35 : 0, pitch: -.04, hL: v(.38, .30, .28) }, explain: { yaw: late ? .15 : .7, roll: .1, relaxed: .3 }, soft: { yaw: .75, pitch: .08, relaxed: .5, happy: .3, hL: v(.2, .14, .3), hR: v(-.2, .14, .3) }, glass: { yaw: .75, pitch: .05, Surprised: .3 } }[mood])
  if (seen) Object.assign(g, { yaw: vx * 1.7 - (air ? .3 : .25), pitch: vy, ex: vx * .5, ey: -vy, relaxed: .3 })
  if (hover === 'S') Object.assign(g, { Surprised: .45, happy: 0 }); if (jolt.S > .05) Object.assign(g, { Surprised: jolt.S, happy: 0, hL: v(.34, .56, .28), hR: v(-.34, .56, .28), tilt: Math.sin(now * 26) * jolt.S * .08, speed: 16 })
  // Kai: weightless, knees together, dress in the wind, curious, always turned to whoever matters
  const e = Math.sin(n * 2.6), a = { yaw: -.55, pitch: .02, roll: sw(4, .09), lean: .04, tilt: sw(2, .05), hL: v(.16, .10, .30), hR: v(-.16, .10, .30), fL: v(.05, -.52 + sw(1, .015), -.16), fR: v(-.05, -.44 + sw(3, .02), -.24), kneel: true, curlL: .15, curlR: .15, happy: .15, sad: 0, angry: 0, relaxed: .2, Surprised: 0, ex: 0, ey: 0, talk: amps(aT), air }
  if (it >= 0 && it < 9.4 && aT) Object.assign(a, { hR: v(-.27, .42 + e * .04, .30), hL: v(.24, .40 - e * .05, .30), happy: .4 })
  if (it > 12.9 && it < 14.6) Object.assign(a, { hR: v(-.14, .46, .28), hL: v(.14, .46, .28), happy: .8, pitch: still ? .1 : .1 + Math.sin(n * 9) * .1 })
  if (tired) Object.assign(a, { pitch: .1, roll: -.12, happy: 0, relaxed: 0, sad: it > 18 ? .35 : .1 }); if (it > 21.4 || (bt > 0 && bt < 5) || et > 0) Object.assign(a, { yaw: .34 + vx, pitch: vy, ex: vx * .5, ey: -vy })
  if (it > 21.4 && it < 23.8) Object.assign(a, { hR: v(-.42, .30, .20), curlR: .1 }); if (bt > 0 && bt < 5) Object.assign(a, { hL: v(.30, .44 + e * .04, .28), happy: .6 })
  if (sad) Object.assign(a, { yaw: -.6, pitch: .08, sad: .3, happy: 0, hR: bt > 12.5 ? v(-.40, .30, .28) : a.hR })
  if (et > 0 && et < 42) Object.assign(a, { hR: et > 39.3 ? v(-.46, .42, .26) : a.hR, point: et > 39.3 ? 'R' : '', yaw: et > 39.3 ? .3 : .34 + vx, sad: et < 39.3 ? .2 : 0, happy: et > 39.3 ? .5 : .1 })
  if (air > .25) Object.assign(a, { yaw: aT ? .55 : -.5, pitch: 0, hL: aT ? v(.46, .42 + e * .03, .26) : v(.30, .24 + sw(2, .04), .14), hR: v(-.32, .22 + sw(5, .04), .14), curlL: .08, speed: 4 })
  if (mood && aT) Object.assign(a, { speed: 8 }, {
    explain: u < .3 ? { yaw: -.6, hR: v(-.30, .56, .28), hL: v(.20, .20, .24), happy: .5, roll: .12 } : u < .72 ? { yaw: .75, pitch: .04, hL: v(.56, .50 + e * .03, .16), point: 'L', hR: v(-.22, .16, .24), happy: .4, tilt: -.08 } : { yaw: -.5, hL: v(.44, .36, .28), hR: v(-.44, .36, .28), happy: .65, roll: -.1 },
    tease: late ? { yaw: -.8, roll: -.2, happy: .8, hR: v(-.52, .50 + wob(9, .03), .22), point: 'R', hL: v(.20, .16, -.05), lean: .16 } : { yaw: -.7, roll: .16, happy: .5, hL: v(.05, .47, .20), hR: v(-.14, .24, .24) },
    soft: { yaw: -.8, pitch: .1, relaxed: .5, happy: .3, hR: v(-.54, .40, .20), hL: v(.10, .30, .20), lean: .12 },
    viewer: { yaw: .1 + vx, pitch: vy, happy: .5, hL: v(.34, .46 + e * .03, .32) }, think: { roll: .24, pitch: -.16, yaw: .2, hL: v(.04, .48, .20), hR: v(.02, .22, .24), happy: .3 },
    glass: { yaw: .15 + vx, pitch: vy + .04, happy: .7, Surprised: .2, lean: .14, roll: wob(2.2, .1), hR: v(-.24, .56, .38 + Math.max(0, wob(16, .09)) * (u < .4 ? 1 : 0)), hL: v(.26, .54, .36), curlR: u < .4 ? .9 : .05, curlL: .05 },
  }[mood])
  if (mood && sT) Object.assign(a, { down: { yaw: -.8, pitch: .12, sad: .4, happy: 0, lean: .14, hR: v(-.52, .36, .18) }, shrug: { yaw: -.7, roll: .22, hL: v(.05, .46, .20) }, annoyed: { yaw: -.75, happy: .9, hR: v(-.04, .50, .20), tilt: wob(14, .04) }, laugh: { yaw: -.7, happy: .95, hL: v(.06, .38 + wob(16, .03), .28), hR: v(-.06, .38 - wob(16, .03), .28) }, soft: { yaw: -.75, relaxed: .5, happy: .4, roll: -.12 }, peek: { yaw: .1 + vx, pitch: vy, Surprised: .3 } }[mood])
  if (seen) Object.assign(a, { yaw: vx * 1.7 + (air ? -.05 : .3), pitch: vy, ex: vx * .5, ey: -vy }); if (hover === 'A') Object.assign(a, { happy: .7, hR: v(-.34, .66 + e * .05, .2), curlR: .04 })
  if (jolt.A > .05) Object.assign(a, { happy: 1, tilt: Math.sin(now * 22) * jolt.A * .1, hL: v(.4, .55, .2), hR: v(-.4, .55, .2), speed: 14 })
  if (beat !== lastBeat && !still) { lastBeat = beat; const q = (sT ? me : ai).q, o = (sT ? ai : me).q, side = beat % 2 ? 'hL' : 'hR', f = .5 + amp; q.pitch += .9 * f; q.roll += (beat % 4 < 2 ? .5 : -.5) * f; q[side].y += 1.0 * f; q[side].z += .5 * f; if (beat % 6 === 0) o.pitch += 1.3 }
  // where their bodies are: springs, pushed by the scroll, by a poke, by each other
  const h = Math.min(dt, .033), fl = still ? 0 : air, near = { tease: -.13, soft: -.10, explain: .06, glass: .10 }[aT ? mood : ''] ?? (sT && mood === 'down' ? -.12 : 0)
  if (!still) { B.S.step(h, mix(190, 34, air), mix(17, 5, air), 0, -cl(vel * .035, -70, 90) * air); B.A.step(h, 26, 6.5, near * S, -cl(vel * .016, -34, 40) * air + (mood === 'glass' && aT ? S * .10 : 0)); B.lap.step(h, mix(400, 16, air), mix(40, 2.6, air), B.S.x * 1.3, B.S.y * 1.5 - cl(vel * .03, -50, 60) * air) }
  if (back > .92 !== landed) { landed = back > .92; if (landed && !still) { B.S.kick(0, 420, .6); me.q.lean += 3; me.q.pitch += 5; burst(px, py, 22, '/|\\,', '#2f8f8c', 380) } }
  const put = (r, x, y, yaw, z, rx) => { r.position.set((x - W / 2) / S, (H / 2 - y) / S, 0); r.rotation.set(rx, yaw, z) }
  put(me.root, px + B.S.x, py + Math.min(B.S.y, air > .5 ? 1e3 : 7), .36 + Math.sin(n * .5) * .35 * fl, (-.16 + Math.sin(n * .7) * .16) * fl - B.S.r, (-.22 + Math.sin(n * .43) * .14) * fl)
  put(ai.root, qx + B.A.x, py + B.A.y - S * (.30 + (still ? 0 : Math.sin(n * 1.1 + 1.3) * .03)), -.36 + .3 * air, (still ? 0 : Math.sin(n * .8) * .05) - .1 * air - B.A.r, .08)
  big = damp(big, mood === 'glass' && aT ? 1.16 : .92, 5, dt); ai.root.scale.setScalar(big)
  const lx = cl((B.lap.x - B.S.x) / S, -.4, .4) * fl, lyy = cl((B.lap.y - B.S.y) / S, -.4, .4) * fl
  lap.position.set(air * -.44 + lx, .105 - air * .12 - lyy, .33 + air * .10); lap.rotation.set(air * (.5 + sw(1, .3)) + lyy, air * sw(2, .5), air * .5 - B.lap.r * fl)
  if (sad || met) lap.children[1].rotation.x = damp(lap.children[1].rotation.x, .42, 3, dt)
  me.boost = amps(aT) * .8; me.update(dt, now, g, still); ai.update(dt, now + 1.7, a, still)
}
const linksY = () => { const l = $('.links'); return l.offsetTop + l.offsetHeight + l.offsetParent.offsetTop } // the two at the end always fit under the links
let lastBeat = 0, landed = false, big = .92, thrown = false
let hover = null, qs = 0, ox = 0, oy = 0, last = 0, crack = 0, vel = 0, ly = 0, drift = 0
function frame(ms) {
  now = ms / 1000; const dt = Math.min(now - last, .05); last = now
  // a talk with no recording yet is digital silence: move the mouth anyway
  if (an && track) { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) s += (v - 128) ** 2; amp = damp(amp, s || !talker ? cl(Math.sqrt(s / 512) / 26) : .5 * Math.abs(Math.sin(now * 9) * Math.sin(now * 5.3)), 20, dt) } else amp = damp(amp, 0, 10, dt)
  director(dt, scrollY); captions(); direct(dt); wet?.gain.setTargetAtTime(talker === 'A' ? .55 : 0, ac.currentTime, .05)
  const y = scrollY, endTop = $('#end').offsetTop, f = sm(H * .1, H * 1.0, y), back = sm(endTop - H * .75, endTop - H * .1, y), d = sm(endTop - H * 1.35, endTop - H * .55, y)
  document.body.classList.toggle('dawn', d > .5); if (phase === 'gate' || !on) $('#gate').style.opacity = cl(1 - y / (H * .3)); else $('#gate').style.opacity = ''
  vel = damp(vel, (y - ly) / Math.max(dt, .008), 8, dt); ly = y; const air = f * (1 - back)
  drift += dt * (still ? 0 : 26 + air * 230)
  const it = phase === 'intro' && track ? cue('intro') : -1, bt = phase === 'bridge' && track ? cue('bridge') : -1, et = back > .8 && track?.lines === END ? cue('end') : -1
  crack = bt > 8.6 || (crack > 0 && y < H * 1.2 && phase !== 'intro' && !(phase === 'gate' && y < 4)) ? crack + dt : 0
  const u = phone ? Math.min(W / 390, 1.15) * .84 : cl(H / 900, .68, 1.3) * 1.32, zoom = still ? 1 : 1 + sm(12, 22, it) * .08 * (it > 0 ? 1 : 0)
  const gateX = phone ? 0 : (phase === 'gate' ? W * .16 : 0); st.gx = damp(st.gx ?? gateX, gateX * (1 - f), 2.2, dt)
  const top = H * (phone ? .74 : .72), endY = H * .82, cx = W / 2 + st.gx
  const mr = Math.min(W * (phone ? .4 : .235), H * .35), mx = mix(mix(cx, phone ? 58 : W * .19, f), W / 2, back), mR = mr * mix(mix(1, phone ? .5 : .74, f), 1.15, back) * zoom * (1 + (cam.z - 1) * .35)
  // which sky are we in: 0 at the top, then one per section
  let sky = 0; falls.forEach((e, i) => { const a = i ? falls[i - 1].offsetTop : 0; sky += sm(a + (e.offsetTop - a) * .25, a + (e.offsetTop - a) * .8, y) })
  qs = sky; ox = damp(ox, still ? 0 : ptr.x / W * 2 - 1, 3, dt); oy = damp(oy, still ? 0 : ptr.y / H * 2 - 1, 3, dt); const near = (i) => cl(1 - Math.abs(qs - i))
  paintSky(W, H, still ? 0 : now, d, air, y / H, mx - ox * 9, mix(mix(top - 175 * u, phone ? H - 130 : H * .42, f), H * .66, back) - oy * 6, mR, tone(qs), near(1) + near(0) * .22, .35 + near(5) * .9 + near(4) * .4, ox, oy)
  g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H)
  const sc = { W, H, t: still ? 20 : now, fly: drift + y * .5, mx: -ox, my: -oy, P: ptr, shots, X: mx - ox * 9, Y: mix(top - 175 * u, phone ? H - 130 : H * .42, f) - oy * 6, R: mR }; skies(g, qs, 1 - d, sc); for (const q of stars) { const p = (now - q.t) / .9; if (p < 1) star(g, q.x, q.y, 200, p, 1) }
  // loose characters: the rest of his world going past, parting around the pointer
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9fff4'; const RA = (.08 + air * .26) * (1 - back)
  for (const p of rain) { const span = H + 80, py = span - ((p.y * span + drift * p.z + y * p.z * .55) % span) - 40, z = (phone ? 13 : 18) * (p.z + .5); g.save(); const RY = f > .02 ? py : H - py, dx = p.x * W - ptr.x, dy = RY - ptr.y, dd = Math.hypot(dx, dy) || 1, ps = Math.exp(-dd * dd / 14000) * 90; g.translate(p.x * W + dx / dd * ps - ox * p.z * 14, RY + dy / dd * ps); g.rotate(p.r + (still ? 0 : now * .3 * (p.r - 3) * .3)); g.globalAlpha = RA * (.35 + p.z * .65) * (p.x > (phone ? 0 : .34) ? mix(1, .28, f) : 1); g.font = `500 ${z}px "Sometype Mono", monospace`; g.fillText(p.c, 0, 0); g.restore() }
  g.globalAlpha = 1
  const brk = cl(y / (H * .95))
  // both always run: a clod that has let go finishes its fall even after you have scrolled past
  slab(g, cx, top - y * .12, y / (H * .95), crack, H, dt, still)
  slabDawn(g, W / 2, endY, 1 - sm(endTop - H * .7, endTop - H * .02, y) + Math.max(0, (endTop - H * .7 - y) / H), 0, H, dt, still)
  // the two of them, sitting, falling, landing
  const s = u * mix(mix(1, phone ? .36 : .74, f), Math.min(phone ? .66 : .64, (endY - linksY() - 6) / (u * 272 * 1.3)), back) * zoom * cam.z, S = s * 272, bob = still ? 0 : Math.sin(now * .9) * 14 * air
  const px = mix(mix(cx - .42 * S, phone ? 46 : W * .19 - .34 * S, f), W / 2 - .42 * S, back) + cam.x * S, py = mix(mix(top, phone ? H - 96 : H * .5, f), endY, back) + bob, qx = px + .84 * S
  spot = { px, qx, py, S }; const hv = who(ptr.x, ptr.y); if (hv !== hover) { hover = hv; document.body.style.cursor = hv ? 'pointer' : '' } jolt.S = damp(jolt.S, 0, 2.6, dt); jolt.A = damp(jolt.A, 0, 2.6, dt)
  const sun = sm(.93, 1, back); if (brk < .5) blades(g, cx, top - y * .12 + 2, W * .62, now, still, false, 1 - sm(.3, .5, brk), ptr, true); if (back > .9) blades(g, W / 2, endY + 2, W * .62, now, still, true, sun, ptr, true)
  if (cast) {
    // letters drift up off him, the way embers leave a fire
    g.fillStyle = d > .5 ? '#2b8c96' : '#c9fff6'; g.textAlign = 'center'; for (let i = 0; i < 26; i++) { const p = rain[i], k = (p.y + now * (still ? 0 : .07 + p.z * .06)) % 1; g.globalAlpha = Math.sin(k * 3.14) * .75 * castIn; g.font = `500 ${7 + p.z * 8}px "Sometype Mono", monospace`; g.fillText(p.c, qx + (p.x - .5) * S * .95 + Math.sin((still ? 0 : now) + p.r) * 8, py + S * .55 - k * S * 1.65) } g.globalAlpha = 1
    castIn = Math.min(1, castIn + dt * 1.6); act(it, bt, et, back, air, dt, px, py, qx, S)
    const sp = talker === 'A' ? amp : 0, hy = py - S * .45, R = S * (1.0 + sp * .35), h = g.createRadialGradient(qx, hy, 4, qx, hy, R); h.addColorStop(0, `rgba(150,250,240,${(.42 + sp * .3) * (1 - d) * castIn})`); h.addColorStop(1, 'rgba(110,230,230,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = h; g.fillRect(qx - R, hy - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'
    cast.draw(g, cast.ai, { W, H, D, S, d, alpha: .93 * castIn }); cast.draw(g, cast.me, { W, H, D, S, d, alpha: castIn })
  }
  // grass in front of them, bending in the same wind as his hair
  if (brk < .5) blades(g, cx, top - y * .12 + 3, W * .62, now, still, false, 1 - sm(.3, .5, brk), ptr); if (back > .9) blades(g, W / 2, endY + 3, W * .62, now, still, true, sm(.93, 1, back), ptr)
  // the missing semicolon: she throws it into his laptop, and it runs
  if (et > 49.5 && et < 51 && !thrown && !still) { thrown = true; lob(qx - S * .3, py - S * .55, px + S * .05, py - S * .12, .75, ';', '#0a7f8f', S * .26, (x, Y) => { burst(x, Y, 16, 'ok;{}', '#0a7f8f', 420); B.S.kick(-160, -300, -1.2); jolt.S = .8 }) } else if (et < 40) thrown = false
  // knocking on the glass between them and you
  if (track?.lines[track.cur]?.[4] === 'glass' && talker === 'A' && said01 < .5 && !still) for (let i = 0; i < 3; i++) { const k = (now * 1.6 + i / 3) % 1; g.globalAlpha = (1 - k) * .7; g.strokeStyle = d > .5 ? '#0a7f8f' : '#e9fffb'; g.lineWidth = 2; g.beginPath(); g.ellipse(qx + B.A.x - S * .22, py + B.A.y - S * .80, k * S * .3, k * S * .3, 0, 0, 7); g.stroke() }
  g.globalAlpha = 1; drawBits(g, still ? 0 : dt, H); g.globalAlpha = 1
  // words sit next to whoever says them
  const low = f > .5 && back < .5, gate = f < .5 && !document.body.classList.contains('on'); capS.classList.toggle('gate', gate); capA.classList.toggle('gate', gate); capS.classList.toggle('low', low); capA.classList.toggle('low', low)
  if (!phone) {
    if (low || gate) { capA.style.left = capS.style.left = '32px'; capA.style.top = capS.style.top = H * (gate ? .56 : .77) + 'px' } else { capS.style.left = Math.max(32, (back > .5 ? px - S * .5 : mx - mR - 26) - Math.min(W * .24, 340)) + 'px'; capA.style.left = (back > .5 ? qx + S * .34 : mx + mR + 30) + 'px'; capA.style.top = py - S * .72 + 'px'; capS.style.top = py - S * .72 + 'px' }
  }
  // screens tumble slowly as they pass
  if (!still) falls.forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.bottom < -200 || r.top > H + 200) return; const k0 = r.top / H, k = Math.sign(k0) * Math.max(0, Math.abs(k0) - .12), q = i % 2 ? -1 : 1
    const fig = e.querySelector('figure'); if (fig) fig.style.transform = `perspective(1300px) translateY(${k * 60}px) rotateY(${ox * 3}deg) rotateX(${-oy * 2}deg) rotate(${q * k * 13}deg)`
    e.querySelectorAll('li').forEach((l, j) => { l.style.transform = `translateX(${Math.max(0, k) * (j + 1) * 26}px) rotate(${Math.max(0, k) * (j % 2 ? -5 : 5)}deg)` }) })
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
// your turn: what you type goes out as a mail to him
$('#ask').onsubmit = (e) => { e.preventDefault(); location.href = `mailto:suraj04patel@gmail.com?subject=${encodeURIComponent('Let us build something')}&body=${encodeURIComponent(e.target.idea.value)}` }
if (import.meta.env?.DEV) window.dbg = { el, get phase() { return phase }, get amp() { return amp }, get cast() { return cast }, shots, clock, said, falls }

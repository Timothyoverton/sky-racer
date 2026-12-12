// All sound is synthesised with Web Audio (no asset files, nothing to download):
//   biplane – a throbbing radial piston: saw + square, low-passed, with a firing-rate throb
//   stunt   – a smooth, higher inline-six wail with a fast three-blade beat
//   jet     – turbine: whooshing filtered noise, a rising whine and an afterburner roar on boost
// plus wind, loop chimes, boost whoosh, crash boom and countdown beeps.
// `update(sim, phase)` runs once per frame; everything else is fire-and-forget.
import { clamp } from './noise.js'

let ctx = null, master = null, noiseBuf = null, engine = null, wind = null
let muted = (() => { try { return localStorage.getItem('sky-racer:muted') === '1' } catch { return false } })()
let lastEvent = 0

const now = () => ctx.currentTime
const ramp = (param, v, tc = 0.08) => param.setTargetAtTime(v, now(), tc)

// Browsers only allow audio after a user gesture; call this from key/pointer handlers.
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = muted ? 0 : 0.6
  const comp = ctx.createDynamicsCompressor()
  master.connect(comp).connect(ctx.destination)
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}

export function toggleMute() {
  muted = !muted
  try { localStorage.setItem('sky-racer:muted', muted ? '1' : '0') } catch { /* storage unavailable */ }
  if (master) ramp(master.gain, muted ? 0 : 0.6, 0.02)
  return muted
}

const noise = () => {
  const n = ctx.createBufferSource()
  n.buffer = noiseBuf
  n.loop = true
  n.start()
  return n
}
const filter = (type, freq, q = 0.7) => {
  const f = ctx.createBiquadFilter()
  f.type = type; f.frequency.value = freq; f.Q.value = q
  return f
}
const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g }
const osc = (type, freq) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o }

// ---------- engines ----------
// Each returns { out, set(speed01, boost, power), stop() }. speed01 ~0.5..1.5, power 0..1.
function biplaneEngine() {
  const out = gain(0)
  const saw = osc('sawtooth', 50), sq = osc('square', 25)
  const lp = filter('lowpass', 520, 0.9)
  const throb = gain(0.55) // amplitude swings with the firing rate
  const lfo = osc('sine', 14), lfoDepth = gain(0.45)
  lfo.connect(lfoDepth).connect(throb.gain)
  const sawG = gain(0.5), sqG = gain(0.35)
  saw.connect(sawG).connect(lp); sq.connect(sqG).connect(lp)
  lp.connect(throb).connect(out)
  const n = noise(), nf = filter('bandpass', 380, 0.8), ng = gain(0.1)
  n.connect(nf).connect(ng).connect(out)
  return {
    out,
    set(v, boost, power) {
      const rpm = 0.8 + 0.5 * v + 0.3 * boost
      ramp(saw.frequency, 46 * rpm); ramp(sq.frequency, 23 * rpm)
      ramp(lfo.frequency, 11 * rpm); ramp(lp.frequency, 380 + 420 * rpm)
      ramp(ng.gain, 0.07 + 0.08 * power)
    },
    stop() { [saw, sq, lfo, n].forEach((o) => o.stop()) },
  }
}

function stuntEngine() {
  const out = gain(0)
  const a = osc('sawtooth', 110), b = osc('sawtooth', 110.7), c = osc('square', 220)
  b.detune.value = 9
  const lp = filter('lowpass', 1500, 1.1)
  const beat = gain(0.8)
  const lfo = osc('sine', 20), lfoDepth = gain(0.2)
  lfo.connect(lfoDepth).connect(beat.gain)
  const ag = gain(0.4), bg = gain(0.4), cg = gain(0.12)
  a.connect(ag).connect(lp); b.connect(bg).connect(lp); c.connect(cg).connect(lp)
  lp.connect(beat).connect(out)
  const n = noise(), nf = filter('highpass', 2500), ng = gain(0.015)
  n.connect(nf).connect(ng).connect(out)
  return {
    out,
    set(v, boost, power) {
      const rpm = 0.75 + 0.5 * v + 0.35 * boost
      ramp(a.frequency, 105 * rpm); ramp(b.frequency, 105 * rpm); ramp(c.frequency, 210 * rpm)
      ramp(lfo.frequency, 15 * rpm); ramp(lp.frequency, 900 + 1300 * rpm)
      ramp(ng.gain, 0.012 + 0.03 * power)
    },
    stop() { [a, b, c, lfo, n].forEach((o) => o.stop()) },
  }
}

function jetEngine() {
  const out = gain(0)
  const n1 = noise(), body = filter('bandpass', 900, 0.6), bodyG = gain(0.5)
  n1.connect(body).connect(bodyG).connect(out)
  const n2 = noise(), rumble = filter('lowpass', 260), rumbleG = gain(0.6)
  n2.connect(rumble).connect(rumbleG).connect(out)
  const whine = osc('sine', 1300), whine2 = osc('triangle', 2600), whineG = gain(0.035), whine2G = gain(0.012)
  whine.connect(whineG).connect(out); whine2.connect(whine2G).connect(out)
  const n3 = noise(), roar = filter('bandpass', 180, 0.5), roarG = gain(0) // afterburner
  n3.connect(roar).connect(roarG).connect(out)
  return {
    out,
    set(v, boost, power) {
      const spool = 0.6 + 0.5 * v
      ramp(body.frequency, 600 + 1100 * spool); ramp(bodyG.gain, 0.25 + 0.4 * power)
      ramp(rumbleG.gain, 0.35 + 0.35 * power)
      ramp(whine.frequency, 900 + 1500 * spool); ramp(whine2.frequency, 1800 + 3000 * spool)
      ramp(whineG.gain, 0.02 + 0.03 * spool)
      ramp(roarG.gain, 1.1 * boost); ramp(roar.frequency, 160 + 120 * boost)
    },
    stop() { [n1, n2, n3, whine, whine2].forEach((o) => o.stop()) },
  }
}

const ENGINES = { biplane: biplaneEngine, stunt: stuntEngine, jet: jetEngine }

function makeWind() {
  const out = gain(0)
  const n = noise(), f = filter('bandpass', 700, 0.4)
  n.connect(f).connect(out).connect(master)
  return { out, f }
}

// ---------- one-shot effects ----------
function tone(freq, t0, dur, type = 'sine', vol = 0.22, freqEnd = null) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t0)
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur)
  g.gain.setValueAtTime(0, t0)
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(master)
  o.start(t0); o.stop(t0 + dur + 0.05)
}

function burst(dur, f0, f1, vol, type = 'lowpass') {
  const n = ctx.createBufferSource(), f = filter(type, f0, 0.8), g = ctx.createGain(), t = now()
  n.buffer = noiseBuf
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  n.connect(f).connect(g).connect(master)
  n.start(t); n.stop(t + dur + 0.05)
}

const CHIMES = { hit: [660, 990], tight: [880, 1320], high: [784, 1175], tiny: [1047, 1568] }

function onEvent(e) {
  const t = now()
  if (CHIMES[e.kind]) {
    const [a, b] = CHIMES[e.kind]
    tone(a, t, 0.25, 'triangle', 0.2); tone(b, t + 0.07, 0.35, 'triangle', 0.18)
  } else if (e.kind === 'miss') tone(180, t, 0.3, 'sine', 0.16, 110)
  else if (e.kind === 'boost') {
    if (e.text === 'BOOST READY') { tone(520, t, 0.12, 'square', 0.08); tone(780, t + 0.1, 0.12, 'square', 0.08); tone(1040, t + 0.2, 0.2, 'square', 0.08) }
    else burst(0.9, 400, 3000, 0.35, 'bandpass') // whoosh
  } else if (e.kind === 'crash') {
    burst(1.4, 1800, 70, 0.9)
    tone(70, t, 0.6, 'sine', 0.6, 30)
  } else if (e.kind === 'finish') [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 'triangle', 0.2))
}

export function countdownBeep(n) {
  if (!ctx) return
  if (n > 0) tone(440, now(), 0.18, 'square', 0.1)
  else tone(880, now(), 0.4, 'square', 0.12)
}

// ---------- per-frame ----------
export function update(s, phase) {
  if (!ctx || !s) return
  // Engine follows the plane choice.
  if (!engine || engine.id !== s.plane.id) {
    engine?.stop()
    engine = { id: s.plane.id, ...ENGINES[s.plane.id]() }
    engine.out.connect(master)
  }
  if (!wind) wind = makeWind()

  const live = phase === 'flying' && s.status === 'flying'
  const idle = phase === 'countdown'
  const glide = phase === 'finished'
  const vol = live ? 1 : idle ? 0.4 : glide ? 0.25 : 0
  const power = live ? clamp(0.55 + s.pIn * 0.3 + s.boost * 0.4, 0.3, 1) : 0.4
  const v01 = clamp(s.v / s.plane.cruise, 0.4, 1.5)
  ramp(engine.out.gain, 0.5 * vol, 0.12)
  engine.set(idle ? 0.7 : v01, live ? s.boost : 0, power)
  const w = live ? clamp(s.v / s.plane.max, 0, 1.4) : 0
  ramp(wind.out.gain, 0.16 * w * w + 0.1 * (live ? s.boost : 0), 0.15)
  ramp(wind.f.frequency, 500 + 900 * w, 0.15)

  // Sound effects for new sim events (skipped in the menu's attract mode).
  if (s.seq < lastEvent) lastEvent = 0 // fresh sim
  for (const e of s.events) {
    if (e.id <= lastEvent) continue
    lastEvent = e.id
    if (phase !== 'menu') onEvent(e)
  }
}

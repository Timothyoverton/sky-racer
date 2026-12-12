// The whole game rules in one pure module: arcade-realistic flight, collision,
// loops, scoring and respawn. No rendering and no browser APIs, so the headless
// autopilot harness and the React loop run exactly the same code.
//
// Orientation: yaw psi (0 = facing -Z, positive = left), pitch theta (positive =
// nose up), bank phi (positive = right wing down).
import { clamp } from './noise.js'
import { RING_KINDS } from './tracks.js'

export const G = 9.81
const CRASH_PENALTY = 250
export const MAX_CRASHES = 3
export const MAX_BOOSTS = 3 // stored charges
const BOOST_TIME = 2.5 // seconds of boost per charge
const BOOST_SPEED = 0.4 // +40% speed at full boost
const RESPAWN_DELAY = 1.6
const INVULN = 2

export const forward = (s) => {
  const c = Math.cos(s.theta)
  return [-Math.sin(s.psi) * c, Math.sin(s.theta), -Math.cos(s.psi) * c]
}

export function createSim(world, plane) {
  const s = {
    world, plane,
    status: 'ready', // ready | flying | crashed | finished
    t: 0, score: 0, chain: 0, bestChain: 0, next: 0,
    hits: 0, misses: 0, crashes: 0, invuln: 0, crashT: 0, boosts: 0, boost: 0, boostT: 0,
    daring: false, daringScore: 0,
    ringState: new Uint8Array(world.rings.length), // 0 pending, 1 hit, 2 missed
    ringVer: 0, events: [], seq: 0, result: null, cp: world.start, tick: 0,
    x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, ppsi: 0, ptheta: 0, pphi: 0, psi: 0, theta: 0, phi: 0, v: 0, pIn: 0, rIn: 0,
    crashX: 0, crashY: 0, crashZ: 0, crashWhy: '',
  }
  place(s, world.start)
  return s
}

function place(s, p) {
  s.x = s.px = p.x; s.y = s.py = p.y; s.z = s.pz = p.z
  s.psi = s.ppsi = p.psi; s.theta = s.ptheta = p.theta; s.phi = s.pphi = 0
  s.v = s.plane.cruise; s.pIn = 0; s.rIn = 0; s.boost = 0; s.boostT = 0
}

export function begin(s) {
  s.status = 'flying'
}

function emit(s, kind, text, pts = 0) {
  s.events.push({ id: ++s.seq, kind, text, pts })
  if (s.events.length > 40) s.events.shift()
}

const multiplier = (chain) => 1 + 0.2 * Math.min(chain, 10)

function passRing(s, k, crossX, crossY, crossZ) {
  const R = s.world.rings[k]
  const dist = Math.hypot(crossX - R.x, crossY - R.y, crossZ - R.z)
  s.cp = s.world.ringPose(R)
  if (dist <= R.r) {
    s.chain++
    s.bestChain = Math.max(s.bestChain, s.chain)
    if (s.chain % 3 === 0) { // three in a row earns a boost charge
      s.boosts = Math.min(MAX_BOOSTS, s.boosts + 1)
      emit(s, 'boost', 'BOOST READY', 0)
    }
    s.hits++
    s.ringState[k] = 1
    const precision = Math.round(50 * (1 - dist / R.r))
    const pts = Math.round((R.pts + precision) * multiplier(s.chain - 1))
    s.score += pts
    const label = R.kind === 'ring' && precision > 38 ? 'PERFECT' : RING_KINDS[R.kind].label
    emit(s, R.kind === 'ring' ? 'hit' : R.kind, label, pts)
  } else {
    s.chain = 0
    s.misses++
    s.ringState[k] = 2
    emit(s, 'miss', 'MISSED', 0)
  }
  s.ringVer++
}

function finish(s) {
  s.status = 'finished'
  const par = (s.world.length / s.plane.cruise) * 1.1
  const timeBonus = Math.max(0, Math.round((par - s.t) * 15))
  const cleanBonus = s.crashes === 0 ? 500 : 0
  s.score += timeBonus + cleanBonus
  s.result = {
    outcome: 'complete', score: Math.round(s.score), time: s.t, hits: s.hits, total: s.world.rings.length,
    crashes: s.crashes, bestChain: s.bestChain, timeBonus, cleanBonus, daring: Math.round(s.daringScore),
  }
  emit(s, 'finish', 'FINISH', timeBonus + cleanBonus)
}

// Third crash: the round is over, scored as it stands.
function endRound(s) {
  s.status = 'finished'
  s.result = {
    outcome: 'crashed', score: Math.round(s.score), time: s.t, hits: s.hits, total: s.world.rings.length,
    crashes: s.crashes, bestChain: s.bestChain, timeBonus: 0, cleanBonus: 0, daring: Math.round(s.daringScore),
  }
  emit(s, 'crash', 'ROUND OVER', 0)
}

function crash(s, why) {
  s.status = 'crashed'
  s.crashT = RESPAWN_DELAY
  s.crashes++
  s.chain = 0
  s.crashX = s.x; s.crashY = s.y; s.crashZ = s.z; s.crashWhy = why
  const pen = Math.min(Math.round(s.score), CRASH_PENALTY)
  s.score -= pen
  emit(s, 'crash', why, -pen)
}

export function step(s, inp, dt) {
  if (s.status === 'crashed') {
    s.t += dt
    s.crashT -= dt
    if (s.crashT <= 0) {
      if (s.crashes >= MAX_CRASHES) { endRound(s); return }
      place(s, s.cp)
      s.status = 'flying'
      s.invuln = INVULN
    }
    return
  }
  if (s.status !== 'flying') return
  const P = s.plane
  s.t += dt
  s.tick++
  if (s.invuln > 0) s.invuln -= dt

  // Smooth the (digital) key input into analogue stick movement.
  const k = 1 - Math.exp(-8 * dt)
  s.pIn += (clamp(inp.pitch, -1, 1) - s.pIn) * k
  s.rIn += (clamp(inp.roll, -1, 1) - s.rIn) * k

  // Bank eases toward the stick; with the stick centred it self-levels.
  s.phi += (s.rIn * P.maxBank - s.phi) * (1 - Math.exp(-P.rollRate * dt))

  // Stall: below stall speed the nose drops and the stick goes soft.
  const stall = s.v < P.stall ? clamp((P.stall - s.v) / (P.stall * 0.25), 0, 1) : 0
  let q = s.pIn * P.pitchRate * (1 - stall * 0.9)
  q -= s.theta * P.level * (1 - Math.abs(s.pIn)) // self-level
  q -= P.sag * (1 - Math.cos(s.phi)) // banked turns shed height
  q -= stall * 1.3
  s.theta = clamp(s.theta + q * dt, -1.25, 1.25)

  // Coordinated turn: yaw rate follows bank, shrinking with speed, capped per plane.
  // Boost: Space spends a charge for a burst of speed; it eases in fast and out slowly,
  // and sharpens turning a little so the extra speed stays flyable.
  if (inp.boost && s.boosts > 0 && s.boostT <= 0) { s.boosts--; s.boostT = BOOST_TIME; emit(s, 'boost', 'BOOST', 0) }
  if (s.boostT > 0) s.boostT -= dt
  const bt = s.boostT > 0 ? 1 : 0
  s.boost += (bt - s.boost) * (1 - Math.exp(-(bt ? 5 : 1.2) * dt))
  const turnGain = 1 + 0.6 * s.boost
  const omega = clamp((P.turnK * turnGain * G * Math.tan(s.phi)) / Math.max(s.v, 12), -P.maxTurn * turnGain, P.maxTurn * turnGain)
  s.psi -= omega * dt

  // Speed: automatic throttle toward cruise; climbs bleed speed, dives add it.
  const cruise = P.cruise * (1 + BOOST_SPEED * s.boost)
  const acc = (cruise - s.v) * P.thrustK * (1 + 2 * s.boost) - G * P.gravK * Math.sin(s.theta) - 0.6 * (1 - Math.cos(s.phi))
  s.v = clamp(s.v + acc * dt, 12, P.max * (1 + BOOST_SPEED * s.boost))

  s.px = s.x; s.py = s.y; s.pz = s.z; s.ppsi = s.psi; s.ptheta = s.theta; s.pphi = s.phi
  const f = forward(s)
  s.x += f[0] * s.v * dt
  s.y += f[1] * s.v * dt
  s.z += f[2] * s.v * dt
  if (s.y > s.world.ceiling) { s.y = s.world.ceiling; s.theta = Math.min(s.theta, 0) }

  // Loops: detect crossing the ring plane this step.
  const rings = s.world.rings
  for (let k2 = s.next; k2 < Math.min(s.next + 2, rings.length); k2++) {
    const R = rings[k2]
    const a = (s.px - R.x) * R.nx + (s.py - R.y) * R.ny + (s.pz - R.z) * R.nz
    const b = (s.x - R.x) * R.nx + (s.y - R.y) * R.ny + (s.z - R.z) * R.nz
    if (a < 0 && b >= 0) {
      const t = a / (a - b)
      const cx = s.px + (s.x - s.px) * t, cy = s.py + (s.y - s.py) * t, cz = s.pz + (s.z - s.pz) * t
      if (Math.hypot(cx - R.x, cy - R.y, cz - R.z) > 140) continue // flew past far away
      for (let j = s.next; j < k2; j++) { s.chain = 0; s.misses++; s.ringState[j] = 2; s.ringVer++ }
      passRing(s, k2, cx, cy, cz)
      s.next = k2 + 1
      break
    }
  }
  if (s.next >= rings.length) { finish(s); return }

  // Ground: nose and both wingtips.
  const h = s.world.heightAt(s.x, s.z)
  const half = (P.span / 2) * Math.cos(s.phi), drop = (P.span / 2) * Math.sin(s.phi)
  const rx = Math.cos(s.psi), rz = -Math.sin(s.psi)
  if (s.invuln <= 0) {
    if (s.y - h < 2.2 ||
        s.y - drop - s.world.heightAt(s.x + rx * half, s.z + rz * half) < 0.6 ||
        s.y + drop - s.world.heightAt(s.x - rx * half, s.z - rz * half) < 0.6) {
      crash(s, 'CRASH')
      return
    }
  }

  // Daring: skimming the ground or hugging a canyon wall earns a trickle of points.
  if (s.tick % 4 === 0) {
    const hl = s.world.heightAt(s.x - rx * 85, s.z - rz * 85)
    const hr = s.world.heightAt(s.x + rx * 85, s.z + rz * 85)
    s.daring = s.y - h < 45 || Math.max(hl, hr) > s.y - 8
  }
  if (s.daring) {
    const gain = 30 * multiplier(s.chain) * dt
    s.score += gain
    s.daringScore += gain
  }

  // Strayed too far from the course.
  if (s.tick % 20 === 0 && s.world.nearest(s.x, s.z).d > 1400) crash(s, 'OUT OF BOUNDS')
}

// Reset a run (keeps world and plane).
export function reset(s) {
  s.status = 'ready'
  s.t = 0; s.score = 0; s.chain = 0; s.bestChain = 0; s.next = 0
  s.hits = 0; s.misses = 0; s.crashes = 0; s.invuln = 0; s.crashT = 0; s.boosts = 0; s.boost = 0; s.boostT = 0
  s.daring = false; s.daringScore = 0; s.result = null
  s.ringState.fill(0); s.ringVer++; s.events.length = 0
  s.cp = s.world.start
  place(s, s.world.start)
}

// Player-requested restart from the last loop (costs the same as a crash).
export function abort(s) {
  if (s.status === 'flying') crash(s, 'RESET')
}

// Render pose blended between the last two fixed steps (alpha 0..1) so motion
// stays smooth at any display rate. Only interpolates while actually flying.
export function poseAt(s, alpha, out) {
  const a = s.status === 'flying' ? alpha : 1
  out.x = s.px + (s.x - s.px) * a
  out.y = s.py + (s.y - s.py) * a
  out.z = s.pz + (s.z - s.pz) * a
  out.psi = s.ppsi + (s.psi - s.ppsi) * a
  out.theta = s.ptheta + (s.theta - s.ptheta) * a
  out.phi = s.pphi + (s.phi - s.pphi) * a
  return out
}

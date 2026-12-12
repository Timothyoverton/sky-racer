// Hands-free flying: aim at the next loop (blending toward the one after as we
// close in) and pull up if terrain looms. Drives the menu attract mode, the dev
// `?auto=1` flag and the headless harness.
import { clamp } from './noise.js'
import { forward } from './sim.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export function autopilot(s) {
  const rings = s.world.rings
  const A = rings[Math.min(s.next, rings.length - 1)]
  const B = rings[Math.min(s.next + 1, rings.length - 1)]
  const dA = Math.hypot(A.x - s.x, A.z - s.z)
  const w = A.r < 12 ? 0 : clamp(1 - dA / 90, 0, 1) * 0.6 // small loops: aim dead centre
  // Ease the heading toward the following loop, but hold the height of this one.
  const tx = A.x + (B.x - A.x) * w, ty = A.y, tz = A.z + (B.z - A.z) * w
  const dx = tx - s.x, dz = tz - s.z, dy = ty - s.y
  const hd = Math.hypot(dx, dz) || 1
  const err = wrap(Math.atan2(-dx, -dz) - s.psi)
  let pitch = clamp((clamp(Math.atan2(dy, hd), -0.6, 0.6) - s.theta) * 3, -1, 1)
  // Terrain lookahead.
  const f = forward(s)
  const look = s.v * 1.6
  const ahead = s.world.heightAt(s.x + f[0] * look, s.z + f[2] * look)
  if (ahead > s.y - 25) pitch = 1
  // Spend a charge on a straight, open stretch toward a regular loop.
  const boost = s.boosts > 0 && s.boostT <= 0 && Math.abs(err) < 0.12 && dA > 110 && A.r >= 14
  return { pitch, roll: clamp(-err * 3, -1, 1), boost }
}

// Headless flight check: runs the shared sim at a fixed 60 Hz with the autopilot
// on every plane and prints the outcome. `npm run sim [trackId]`.
import { TRACKS } from '../src/game/tracks.js'
import { PLANES } from '../src/game/planes.js'
import { buildWorld } from '../src/game/world.js'
import { createSim, begin, step } from '../src/game/sim.js'
import { autopilot } from '../src/game/autopilot.js'

const trackId = process.argv[2] || 'red-rock'
const track = TRACKS[trackId]
const t0 = performance.now()
const world = buildWorld(track)
console.log(`${track.name}: ${(world.length / 1000).toFixed(2)} km, ${world.rings.length} loops (built in ${(performance.now() - t0).toFixed(0)} ms)`)

// Tightest bend on the flight line.
let minR = Infinity
for (let i = 1; i < 400; i++) {
  const a = world.pathAt((i - 1) / 400).p, b = world.pathAt(i / 400).p, c = world.pathAt(Math.min(1, (i + 1) / 400)).p
  const ab = Math.hypot(b.x - a.x, b.z - a.z), bc = Math.hypot(c.x - b.x, c.z - b.z)
  const h1 = Math.atan2(b.x - a.x, b.z - a.z), h2 = Math.atan2(c.x - b.x, c.z - b.z)
  const dh = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)))
  if (dh > 1e-4) minR = Math.min(minR, (ab + bc) / 2 / dh)
}
console.log(`tightest bend radius ≈ ${minR.toFixed(0)} m`)

for (const plane of Object.values(PLANES)) {
  const s = createSim(world, plane)
  begin(s)
  while (s.status !== 'finished' && s.t < 600) {
    step(s, autopilot(s), 1 / 60)
  }
  const r = s.result
  console.log(
    `${plane.name.padEnd(16)} ${s.status === 'finished' ? 'finished' : 'DNF     '} t=${s.t.toFixed(1)}s ` +
    `loops ${s.hits}/${world.rings.length} crashes ${s.crashes} score ${Math.round(s.score)}` +
    (r ? ` (time +${r.timeBonus}, clean +${r.cleanBonus}, daring ${r.daring}, chain ${r.bestChain})` : ''),
  )
}

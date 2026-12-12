// Mutable singleton for the live run (world, terrain tiles, sim) plus the few
// actions that move the phase machine. The render loop reads `rt` directly.
import { TRACKS } from './tracks.js'
import { PLANES } from './planes.js'
import { buildWorld } from './world.js'
import { buildTerrain } from './terrainTiles.js'
import { buildScatter } from './scatter.js'
import { createSim, begin, reset } from './sim.js'
import { getState, setState } from './store.js'
import { countdownBeep } from './audio.js'

// pose = interpolated render pose of the plane, refreshed every frame by FlightLoop.
export const rt = { world: null, tiles: null, scatter: null, sim: null, trackId: null, camScale: 1, pose: { x: 0, y: 0, z: 0, psi: 0, theta: 0, phi: 0 } }

const worlds = new Map()

export async function loadTrack(id) {
  setState({ phase: 'loading', progress: 0, track: id })
  let entry = worlds.get(id)
  if (!entry) {
    const world = buildWorld(TRACKS[id])
    const tiles = await buildTerrain(world, (p) => setState({ progress: p }))
    entry = { world, tiles, scatter: buildScatter(world) }
    worlds.set(id, entry)
  }
  rt.world = entry.world
  rt.tiles = entry.tiles
  rt.scatter = entry.scatter
  rt.trackId = id
  newSim()
  setState({ phase: 'menu', worldVersion: getState().worldVersion + 1 })
}

// Fresh sim for the chosen plane. In the menu it flies itself (attract mode).
export function newSim() {
  rt.sim = createSim(rt.world, PLANES[getState().plane])
  reset(rt.sim)
  begin(rt.sim)
}

export function selectPlane(id) {
  setState({ plane: id })
  if (rt.world) newSim()
}

let timer = null
export function startRun() {
  clearInterval(timer)
  rt.sim = createSim(rt.world, PLANES[getState().plane])
  reset(rt.sim)
  setState({ phase: 'countdown', count: 3 })
  countdownBeep(3)
  timer = setInterval(() => {
    const c = getState().count - 1
    countdownBeep(c)
    if (c > 0) return setState({ count: c })
    clearInterval(timer)
    begin(rt.sim)
    setState({ phase: 'flying', count: 0 })
    setTimeout(() => getState().phase === 'flying' && setState({ count: -1 }), 700) // hides "GO"
  }, 800)
}

export function toMenu() {
  clearInterval(timer)
  newSim()
  setState({ phase: 'menu', count: 0 })
}

export function togglePause() {
  const p = getState().phase
  if (p === 'flying') setState({ phase: 'paused' })
  else if (p === 'paused') setState({ phase: 'flying' })
}

// Called by the loop when the run's last loop is crossed.
export function completeRun() {
  const s = rt.sim
  const key = `${getState().track}:${getState().plane}`
  const best = getState().best
  const prev = best[key] || 0
  const record = s.result.score > prev
  if (record) setState({ best: { ...best, [key]: s.result.score } })
  s.result.record = record
  s.result.prevBest = prev
  setState({ phase: 'finished' })
}

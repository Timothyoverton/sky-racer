// Keyboard state and the mapping from keys to flight stick (+pitch = nose up).
import { getState } from './store.js'
import { togglePause } from './runtime.js'
import { rt } from './runtime.js'
import { abort } from './sim.js'

const held = new Set()
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

export function bindKeys() {
  const down = (e) => {
    if (ARROWS.has(e.code)) e.preventDefault()
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause()
    if (e.code === 'KeyR' && getState().phase === 'flying') abort(rt.sim)
  }
  const up = (e) => held.delete(e.code)
  const blur = () => held.clear()
  addEventListener('keydown', down)
  addEventListener('keyup', up)
  addEventListener('blur', blur)
  return () => {
    removeEventListener('keydown', down)
    removeEventListener('keyup', up)
    removeEventListener('blur', blur)
  }
}

const any = (...codes) => codes.some((c) => held.has(c))

// Standard flight: pull back (Down) climbs, push forward (Up) dives; Invert flips it.
export function readStick() {
  const nose = (any('ArrowDown', 'KeyS') ? 1 : 0) - (any('ArrowUp', 'KeyW') ? 1 : 0)
  return {
    pitch: getState().invert ? -nose : nose,
    roll: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0),
  }
}

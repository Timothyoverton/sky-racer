// Keyboard state and the mapping from keys to flight stick (+pitch = nose up).
import { getState } from './store.js'
import { togglePause, startRun, toMenu, rt } from './runtime.js'
import { abort } from './sim.js'

const held = new Set()
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

export function bindKeys() {
  const down = (e) => {
    if (ARROWS.has(e.code)) e.preventDefault()
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause()
    const phase = getState().phase
    if (e.code === 'KeyQ' && phase !== 'menu' && phase !== 'loading') toMenu()
    if (e.code === 'KeyR' && ['countdown', 'flying', 'paused', 'finished'].includes(phase)) startRun()
    if ((e.code === 'Backspace' || e.code === 'Delete') && phase === 'flying') abort(rt.sim)
    if (e.code === 'Enter' && phase === 'menu') startRun()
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

// Up climbs, Down dives.
export function readStick() {
  return {
    pitch: (any('ArrowUp', 'KeyW') ? 1 : 0) - (any('ArrowDown', 'KeyS') ? 1 : 0),
    roll: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0),
  }
}

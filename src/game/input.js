// Keyboard state and the mapping from keys to flight stick (+pitch = nose up).
import { getState } from './store.js'
import { togglePause, startRun, toMenu, rt } from './runtime.js'
import { abort } from './sim.js'
import { initAudio, toggleMute } from './audio.js'

const held = new Set()
let boostPressed = false
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])

export function bindKeys() {
  const down = (e) => {
    initAudio() // audio may only start after a user gesture
    if (ARROWS.has(e.code)) e.preventDefault()
    held.add(e.code)
    if (e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause()
    if (e.code === 'KeyM') toggleMute()
    const phase = getState().phase
    if (e.code === 'KeyQ' && phase !== 'menu' && phase !== 'loading') toMenu()
    if (e.code === 'KeyR' && ['countdown', 'flying', 'paused', 'finished'].includes(phase)) startRun()
    if ((e.code === 'Backspace' || e.code === 'Delete') && phase === 'flying') abort(rt.sim)
    if (e.code === 'Enter' && phase === 'menu') startRun()
    if (e.code === 'Space' && phase === 'flying') boostPressed = true
  }
  const up = (e) => held.delete(e.code)
  const blur = () => held.clear()
  addEventListener('pointerdown', initAudio)
  addEventListener('keydown', down)
  addEventListener('keyup', up)
  addEventListener('blur', blur)
  return () => {
    removeEventListener('pointerdown', initAudio)
    removeEventListener('keydown', down)
    removeEventListener('keyup', up)
    removeEventListener('blur', blur)
  }
}

const any = (...codes) => codes.some((c) => held.has(c))

// Up climbs, Down dives.
export function readStick() {
  const boost = boostPressed
  boostPressed = false // one press = one boost, however many sim steps this frame runs
  return {
    boost,
    pitch: (any('ArrowUp', 'KeyW') ? 1 : 0) - (any('ArrowDown', 'KeyS') ? 1 : 0),
    roll: (any('ArrowRight', 'KeyD') ? 1 : 0) - (any('ArrowLeft', 'KeyA') ? 1 : 0),
  }
}

// The only React-facing state: the phase machine and the player's choices.
// Per-frame flight data lives in the sim singleton (runtime.js), never here.
import { useSyncExternalStore } from 'react'

const KEY = 'sky-racer:v1'
const saved = (() => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} }
})()

// phase: loading | menu | countdown | flying | paused | finished
let state = {
  phase: 'loading', progress: 0, count: 0, worldVersion: 0,
  track: saved.track || 'red-rock',
  plane: saved.plane || 'stunt',
  invert: !!saved.invert,
  best: saved.best || {}, // "track:plane" -> best score
}
const subs = new Set()

export const getState = () => state

export function setState(patch) {
  state = { ...state, ...patch }
  if ('track' in patch || 'plane' in patch || 'invert' in patch || 'best' in patch) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ track: state.track, plane: state.plane, invert: state.invert, best: state.best }))
    } catch { /* storage unavailable */ }
  }
  subs.forEach((f) => f())
}

export function useStore(select) {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f) },
    () => select(state),
  )
}

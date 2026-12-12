// Drives the sim from the render loop at a fixed 60 Hz. Menu = attract mode
// (autopilot); flying = keyboard (or autopilot with ?auto=1 for hands-free checks).
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { rt, completeRun, newSim } from '../game/runtime.js'
import { getState } from '../game/store.js'
import { step, begin, reset } from '../game/sim.js'
import { autopilot } from '../game/autopilot.js'
import { readStick } from '../game/input.js'

const DT = 1 / 60
const AUTO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('auto')

export default function FlightLoop() {
  const acc = useRef(0)
  const idle = useRef(0)

  useFrame((_, dt) => {
    const s = rt.sim
    if (!s) return
    const phase = getState().phase
    const attract = phase === 'menu'
    if (!attract && phase !== 'flying') return

    acc.current += Math.min(dt, 0.25)
    let n = 0
    while (acc.current >= DT && n++ < 15) {
      acc.current -= DT
      step(s, attract || AUTO ? autopilot(s) : readStick(), DT)
      if (s.status === 'finished') break
    }
    if (n >= 15) acc.current = 0

    if (s.status === 'finished') {
      if (attract) {
        idle.current += dt
        if (idle.current > 2.5) { idle.current = 0; newSim() }
      } else completeRun()
    }
  })
  return null
}

// Exposed for browser-driven checks.
if (typeof window !== 'undefined') window.__sky = { rt, getState, begin, reset }

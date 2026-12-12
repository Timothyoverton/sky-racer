// The player's plane: pose from the sim, spinning prop / jet flame, wingtip
// vapour trails, hidden while crashed, blinking while invulnerable.
import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Trail } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { rt } from '../game/runtime.js'
import { useStore } from '../game/store.js'
import { buildPlaneModel, WINGTIPS } from './planeModels.js'

const euler = new THREE.Euler(0, 0, 0, 'YXZ')

export default function PlaneActor() {
  const planeId = useStore((s) => s.plane)
  const gl = useThree((s) => s.gl)
  // Studio reflections for the paint and glass, baked once (no per-frame cost).
  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()
    return tex
  }, [gl])
  const model = useMemo(() => buildPlaneModel(planeId, env), [planeId, env])
  const group = useRef()
  const tipL = useRef(), tipR = useRef()
  const [respawns, setRespawns] = useState(0) // remount trails so they don't streak across a respawn
  const seen = useRef(0)

  useFrame(({ clock }, dt) => {
    const s = rt.sim, g = group.current
    if (!s || !g) return
    const p = rt.pose
    g.position.set(p.x, p.y, p.z)
    euler.set(p.theta, p.psi, -p.phi)
    g.quaternion.setFromEuler(euler)
    const crashed = s.status === 'crashed'
    g.visible = !crashed && (s.invuln <= 0 || Math.floor(clock.elapsedTime * 10) % 2 === 0)
    for (const p of model.userData.spin) p.rotation.z += (30 + s.v * 0.5) * dt
    const f = model.userData.flame
    if (f) {
      const throttle = 0.7 + 0.3 * Math.min(1, s.v / s.plane.cruise)
      f.scale.set(1 + s.boost * 0.5, 1 + s.boost * 0.5, throttle * (1 + s.boost * 1.2) * (0.85 + 0.3 * Math.random()))
    }
    // Wingtip lights steady, tail strobe flashing.
    const nav = model.userData.nav
    if (nav?.[2]) nav[2].visible = Math.floor(clock.elapsedTime * 2.2) % 4 === 0
    if (s.status === 'flying' && s.crashes !== seen.current) { seen.current = s.crashes; setRespawns(s.crashes) }
  })

  const span = WINGTIPS[planeId]
  const key = `${planeId}-${respawns}`
  return (
    <>
      <group ref={group}>
        <primitive object={model} />
        <object3D ref={tipL} position={[-span, 0, 0.4]} />
        <object3D ref={tipR} position={[span, 0, 0.4]} />
      </group>
      <Trail key={key + 'L'} target={tipL} width={0.9} length={7} color="#ffffff" attenuation={(t) => t * t} decay={1.4} />
      <Trail key={key + 'R'} target={tipR} width={0.9} length={7} color="#ffffff" attenuation={(t) => t * t} decay={1.4} />
    </>
  )
}

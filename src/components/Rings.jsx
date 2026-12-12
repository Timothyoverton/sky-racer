// Golden loops. The next one pulses and glows; flown ones fade to green (hit)
// or red (missed) so the line behind you reads at a glance.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const Z = new THREE.Vector3(0, 0, 1)
const mats = {
  pending: new THREE.MeshStandardMaterial({ color: '#e8b21c', emissive: '#ff9d00', emissiveIntensity: 0.9, metalness: 0.85, roughness: 0.28 }),
  next: new THREE.MeshStandardMaterial({ color: '#ffd24a', emissive: '#ffb000', emissiveIntensity: 3.2, metalness: 0.7, roughness: 0.3 }),
  tight: new THREE.MeshStandardMaterial({ color: '#ff7ad9', emissive: '#ff2fb8', emissiveIntensity: 2.2, metalness: 0.7, roughness: 0.3 }),
  hit: new THREE.MeshStandardMaterial({ color: '#66d98a', emissive: '#22c55e', emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.5, transparent: true, opacity: 0.35 }),
  miss: new THREE.MeshStandardMaterial({ color: '#c0392b', emissive: '#7f1d1d', emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.6, transparent: true, opacity: 0.3 }),
}
const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.8, 0.15), transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })

export default function Rings() {
  const refs = useRef([])
  const disc = useRef()
  const rings = rt.world.rings
  const geoms = useMemo(() => {
    const m = new Map()
    for (const r of rings) if (!m.has(r.r)) m.set(r.r, new THREE.TorusGeometry(r.r, Math.max(0.7, r.r * 0.05), 14, 72))
    return m
  }, [rings])
  const quats = useMemo(() => rings.map((r) => new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(r.nx, r.ny, r.nz))), [rings])
  const discGeom = useMemo(() => new THREE.CircleGeometry(1, 48), [])

  useFrame(({ clock }) => {
    const s = rt.sim
    if (!s) return
    const pulse = 1 + 0.035 * Math.sin(clock.elapsedTime * 5)
    for (let i = 0; i < rings.length; i++) {
      const m = refs.current[i]
      if (!m) continue
      const st = s.ringState[i]
      const isNext = i === s.next
      m.material = st === 1 ? mats.hit : st === 2 ? mats.miss : isNext ? mats.next : rings[i].kind === 'tight' ? mats.tight : mats.pending
      m.scale.setScalar(isNext ? pulse : 1)
    }
    const n = rings[s.next]
    if (disc.current) {
      disc.current.visible = !!n
      if (n) {
        disc.current.position.set(n.x, n.y, n.z)
        disc.current.quaternion.copy(quats[s.next])
        disc.current.scale.setScalar(n.r)
      }
    }
  })

  return (
    <group>
      {rings.map((r, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geoms.get(r.r)} material={mats.pending}
              position={[r.x, r.y, r.z]} quaternion={quats[i]} castShadow />
      ))}
      <mesh ref={disc} geometry={discGeom} material={discMat} />
    </group>
  )
}

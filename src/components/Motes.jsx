// Drifting dust motes around the plane: a cheap parallax cue that makes speed
// readable. One Points draw call; positions wrap inside a box that follows the plane.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const N = 260
const BOX = 120

export default function Motes({ color = '#f3dcb8' }) {
  const ref = useRef()
  const base = useMemo(() => Float32Array.from({ length: N * 3 }, () => Math.random() * BOX), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    return g
  }, [])

  useFrame(() => {
    const p = rt.pose
    const a = geo.attributes.position.array
    for (let i = 0; i < N * 3; i += 3) {
      // Wrap each mote into the box centred on the plane.
      a[i] = p.x + ((((base[i] - p.x) % BOX) + BOX) % BOX) - BOX / 2
      a[i + 1] = p.y + ((((base[i + 1] - p.y) % BOX) + BOX) % BOX) - BOX / 2
      a[i + 2] = p.z + ((((base[i + 2] - p.z) % BOX) + BOX) % BOX) - BOX / 2
    }
    geo.attributes.position.needsUpdate = true
  })

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color={color} size={0.5} sizeAttenuation transparent opacity={0.35} depthWrite={false} fog={false} />
    </points>
  )
}

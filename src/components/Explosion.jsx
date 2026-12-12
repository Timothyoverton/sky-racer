// Crash burst: embers and smoke thrown from the impact point.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const N = 56
const dummy = new THREE.Object3D()
const col = new THREE.Color()

export default function Explosion() {
  const mesh = useRef()
  const seen = useRef(0)
  const t0 = useRef(-10)
  const origin = useRef(new THREE.Vector3())
  const parts = useMemo(
    () => Array.from({ length: N }, (_, i) => {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize()
      return { v: v.multiplyScalar(10 + Math.random() * 38), size: 0.8 + Math.random() * 2.2, smoke: i % 3 === 0 }
    }),
    [],
  )

  useFrame(({ clock }) => {
    const s = rt.sim, m = mesh.current
    if (!s || !m) return
    if (s.status === 'crashed' && s.crashes !== seen.current) {
      seen.current = s.crashes
      t0.current = clock.elapsedTime
      origin.current.set(s.crashX, s.crashY, s.crashZ)
    }
    const age = clock.elapsedTime - t0.current
    m.visible = age >= 0 && age < 2.2
    if (!m.visible) return
    for (let i = 0; i < N; i++) {
      const p = parts[i]
      const k = p.smoke ? age * 0.6 : age
      dummy.position.set(
        origin.current.x + p.v.x * k,
        origin.current.y + p.v.y * k - 9 * k * k * (p.smoke ? 0.1 : 1),
        origin.current.z + p.v.z * k,
      )
      const life = Math.max(0, 1 - age / (p.smoke ? 2.2 : 1.4))
      dummy.scale.setScalar(p.size * (p.smoke ? 1 + age * 2.2 : life))
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      if (p.smoke) col.setRGB(0.12 * life, 0.11 * life, 0.1 * life)
      else col.setRGB(4 * life, 1.4 * life * life, 0.25 * life * life)
      m.setColorAt(i, col)
    }
    m.instanceMatrix.needsUpdate = true
    m.instanceColor.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, N]} frustumCulled={false} visible={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  )
}

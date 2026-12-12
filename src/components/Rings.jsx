// The loops. Each kind has its own colour: gold (standard), magenta (tight),
// cyan (high — climb to it), green (needle), chequered (finish). The next one
// pulses and glows; flown ones fade to green (hit) or red (missed).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const Z = new THREE.Vector3(0, 0, 1)

const glow = (color, emissive, idle, next) => ({
  idle: new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: idle, metalness: 0.8, roughness: 0.3 }),
  next: new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: next, metalness: 0.7, roughness: 0.3 }),
})

function chequerTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')
  x.fillStyle = '#f5f5f5'; x.fillRect(0, 0, 64, 64)
  x.fillStyle = '#101010'; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.NearestFilter
  t.repeat.set(14, 1) // 2 cells per tile -> square cells round the tube and ring
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function makeMaterials() {
  const tex = chequerTexture()
  const chequer = (i) => new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: i, metalness: 0.2, roughness: 0.5 })
  return {
    ring: glow('#e8b21c', '#ff9d00', 0.9, 3.2),
    tight: glow('#ff7ad9', '#ff2fb8', 1.6, 3.2),
    high: glow('#7be7ff', '#12b6ff', 1.6, 3.4),
    tiny: glow('#6dffa8', '#16e066', 1.8, 3.6),
    finish: { idle: chequer(0.35), next: chequer(0.9) },
    hit: new THREE.MeshStandardMaterial({ color: '#66d98a', emissive: '#22c55e', emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.5, transparent: true, opacity: 0.35 }),
    miss: new THREE.MeshStandardMaterial({ color: '#c0392b', emissive: '#7f1d1d', emissiveIntensity: 0.4, metalness: 0.5, roughness: 0.6, transparent: true, opacity: 0.3 }),
  }
}
const DISC = { ring: [1.2, 0.8, 0.15], tight: [1.2, 0.3, 0.9], high: [0.2, 0.9, 1.2], tiny: [0.2, 1.2, 0.5], finish: [1, 1, 1] }

export default function Rings() {
  const refs = useRef([])
  const disc = useRef()
  const rings = rt.world.rings
  const mats = useMemo(makeMaterials, [])
  const discMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }), [])
  const geoms = useMemo(() => {
    const m = new Map()
    for (const r of rings) {
      const k = `${r.kind}`
      if (!m.has(k)) m.set(k, new THREE.TorusGeometry(r.r, Math.max(0.7, r.r * (r.kind === 'finish' ? 0.07 : 0.05)), 14, 72))
    }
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
      const st = s.ringState[i], isNext = i === s.next
      const set = mats[rings[i].kind]
      m.material = st === 1 ? mats.hit : st === 2 ? mats.miss : isNext ? set.next : set.idle
      m.scale.setScalar(isNext ? pulse : 1)
    }
    const n = rings[s.next]
    if (disc.current) {
      disc.current.visible = !!n
      if (n) {
        disc.current.position.set(n.x, n.y, n.z)
        disc.current.quaternion.copy(quats[s.next])
        disc.current.scale.setScalar(n.r)
        discMat.color.setRGB(...DISC[n.kind])
      }
    }
  })

  return (
    <group>
      {rings.map((r, i) => (
        <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geoms.get(r.kind)} material={mats[r.kind].idle}
              position={[r.x, r.y, r.z]} quaternion={quats[i]} castShadow />
      ))}
      <mesh ref={disc} geometry={discGeom} material={discMat} />
    </group>
  )
}

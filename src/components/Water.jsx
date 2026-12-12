// The river: a ribbon of water following the carved channel. Low-roughness
// glassy material (the sun glints off it), animated ripples in the normal, and a
// fresnel sky tint toward grazing angles. Cheap: one mesh, one draw call.
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const STEP = 10
const ACROSS = [-1, -0.5, 0, 0.5, 1]

function ribbon(world) {
  const n = Math.ceil(world.length / STEP)
  const pos = new Float32Array((n + 1) * ACROSS.length * 3)
  const idx = []
  let k = 0
  for (let i = 0; i <= n; i++) {
    const a = world.riverAt(i * STEP), b = world.riverAt(Math.min(world.length, i * STEP + 1))
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1
    const rx = -dz / l, rz = dx / l // across-river direction
    for (const o of ACROSS) {
      const half = (a.w + 8) * o
      pos[k++] = a.x + rx * half; pos[k++] = a.y; pos[k++] = a.z + rz * half
    }
  }
  const m = ACROSS.length
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m - 1; j++) {
      const p = i * m + j, q = p + m
      idx.push(p, p + 1, q, p + 1, q + 1, q) // wound so the surface faces up
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export default function Water() {
  const geometry = useMemo(() => ribbon(rt.world), [])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSky: { value: new THREE.Color(rt.world.track.terrain.river.tint || '#a9cbe8') } }), [])
  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: rt.world.track.terrain.river.color || '#2b6670', roughness: 0.07, metalness: 0.15, transparent: true, opacity: 0.92, depthWrite: false })
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uSky;\nvarying vec3 vWPos;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            // Ripples: a few drifting sine layers; analytic gradient tilts the normal.
            vec2 p = vWPos.xz;
            float t = uTime;
            vec2 g = vec2(0.0);
            g += vec2(cos(p.x * 0.55 + t * 1.5) * 0.55, 0.0) * sin(p.y * 0.35 - t * 0.9) * 0.9;
            g += vec2(0.0, cos(p.y * 0.8 - t * 1.9) * 0.8) * sin(p.x * 0.6 + t * 1.1) * 0.7;
            g += vec2(cos(p.x * 1.7 + p.y * 1.1 + t * 2.6), cos(p.x * 1.7 + p.y * 1.1 + t * 2.6) * 0.65) * 0.35;
            vec3 wn = vec3(-g.x, 0.0, -g.y) * 0.06;
            normal = normalize(normal + (viewMatrix * vec4(wn, 0.0)).xyz);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += uSky * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0) * 0.85;`)
    }
    m.customProgramCacheKey = () => 'sky-water'
    return m
  }, [uniforms])

  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime })
  return <mesh geometry={geometry} material={material} receiveShadow renderOrder={2} />
}

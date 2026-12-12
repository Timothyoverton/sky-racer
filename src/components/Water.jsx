// The river: a ribbon of water following the carved channel. Low-roughness
// glassy material (the sun glints off it), animated ripples in the normal, and a
// fresnel sky tint toward grazing angles. Cheap: one mesh, one draw call.
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'

const STEP = 6
const ACROSS = Array.from({ length: 17 }, (_, i) => i / 8 - 1)

function ribbon(world) {
  const n = Math.ceil(world.length / STEP)
  const pos = new Float32Array((n + 1) * ACROSS.length * 3)
  const depth = new Float32Array((n + 1) * ACROSS.length) // water depth per vertex, from the real terrain
  const idx = []
  let k = 0
  for (let i = 0; i <= n; i++) {
    const a = world.riverAt(i * STEP), b = world.riverAt(Math.min(world.length, i * STEP + 1))
    const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1
    const rx = -dz / l, rz = dx / l // across-river direction
    for (const o of ACROSS) {
      const half = (a.w + 10) * o
      const px = a.x + rx * half, pz = a.z + rz * half
      depth[k / 3] = Math.max(0, a.y - world.heightAt(px, pz))
      pos[k++] = px; pos[k++] = a.y; pos[k++] = pz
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
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export default function Water() {
  const geometry = useMemo(() => ribbon(rt.world), [])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uSky: { value: new THREE.Color(rt.world.track.terrain.river.tint || '#a9cbe8') } }), [])
  const material = useMemo(() => {
    const R = rt.world.track.terrain.river
    const m = new THREE.MeshStandardMaterial({ color: R.color || '#2b6670', roughness: 0.05, metalness: 0.1, transparent: true, depthWrite: false })
    uniforms.uShallow = { value: new THREE.Color(R.shallow || '#8aa878') }
    uniforms.uDeep = { value: new THREE.Color(R.color || '#2b6670') }
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aDepth;\nvarying float vDepth;\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = aDepth;\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform vec3 uSky, uShallow, uDeep;\nvarying float vDepth;\nvarying vec3 vWPos;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            // Colour and clarity from depth: clear sandy shallows to deep water, foam at the edge.
            float d = vDepth;
            diffuseColor.rgb = mix(uShallow, uDeep, smoothstep(0.3, 7.0, d));
            diffuseColor.a = mix(0.0, 0.93, smoothstep(0.0, 0.9, d)) * mix(0.72, 1.0, smoothstep(0.5, 3.0, d));
            vec2 q = vWPos.xz;
            float fn = sin(q.x * 1.3 + q.y * 0.7 + uTime * 0.8) * sin(q.y * 1.9 - q.x * 0.5 - uTime * 0.6) * 0.5 + 0.5;
            float foam = (1.0 - smoothstep(0.15, 1.5, d)) * smoothstep(0.2, 0.65, fn) * smoothstep(0.0, 0.15, d);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95), foam * 0.8);
            diffuseColor.a = max(diffuseColor.a, foam * 0.85);
          }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            // Ripples: drifting sine layers; analytic gradient tilts the normal. Calmer in the shallows.
            vec2 p = vWPos.xz;
            float t = uTime;
            vec2 g = vec2(0.0);
            g += vec2(cos(p.x * 0.55 + t * 1.5) * 0.55, 0.0) * sin(p.y * 0.35 - t * 0.9) * 0.9;
            g += vec2(0.0, cos(p.y * 0.8 - t * 1.9) * 0.8) * sin(p.x * 0.6 + t * 1.1) * 0.7;
            float ph = p.x * 1.7 + p.y * 1.1 + t * 2.6;
            g += vec2(cos(ph), cos(ph) * 0.65) * 0.35;
            g += vec2(cos(p.x * 3.1 - t * 3.3), cos(p.y * 2.7 + t * 2.9)) * 0.18;
            vec3 wn = vec3(-g.x, 0.0, -g.y) * 0.07 * mix(0.5, 1.0, smoothstep(0.0, 2.0, vDepth));
            normal = normalize(normal + (viewMatrix * vec4(wn, 0.0)).xyz);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += uSky * pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0) * 0.95 * smoothstep(0.0, 1.5, vDepth);`)
    }
    m.customProgramCacheKey = () => 'sky-water2'
    return m
  }, [uniforms])

  useFrame(({ clock }) => { uniforms.uTime.value = clock.elapsedTime })
  return <mesh geometry={geometry} material={material} receiveShadow renderOrder={2} />
}

// Terrain shading: vertex-coloured strata multiplied by a tileable detail
// texture sampled triplanar at three scales, so cliffs stay crisp up close and
// don't smear at steep angles.
import * as THREE from 'three'
import { tileNoise, lerp } from './noise.js'

function detailTexture(size = 512) {
  const data = new Uint8Array(size * size * 4)
  const octaves = [[8, 0.45], [16, 0.28], [32, 0.17], [64, 0.1]]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0
      for (const [f, a] of octaves) v += a * tileNoise((x / size) * f, (y / size) * f, f)
      v = Math.min(1, Math.max(0, (v - 0.5) * 1.6 + 0.5))
      const o = (y * size + x) * 4
      data[o] = data[o + 1] = data[o + 2] = Math.round(lerp(40, 255, v))
      data[o + 3] = 255
    }
  }
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

export function createTerrainMaterial() {
  const detail = detailTexture()
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0 })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: detail }
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = position;\nvWN = normal;')
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail;\nvarying vec3 vWPos;\nvarying vec3 vWN;\nfloat vDtl;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bw = pow(abs(normalize(vWN)), vec3(5.0));
        bw /= (bw.x + bw.y + bw.z);
        float d1 = texture2D(uDetail, vWPos.zy * 0.02).r * bw.x + texture2D(uDetail, vWPos.xz * 0.02).r * bw.y + texture2D(uDetail, vWPos.xy * 0.02).r * bw.z;
        float d2 = texture2D(uDetail, vWPos.zy * 0.13).r * bw.x + texture2D(uDetail, vWPos.xz * 0.13).r * bw.y + texture2D(uDetail, vWPos.xy * 0.13).r * bw.z;
        float d3 = texture2D(uDetail, vWPos.zy * 0.7).r * bw.x + texture2D(uDetail, vWPos.xz * 0.7).r * bw.y + texture2D(uDetail, vWPos.xy * 0.7).r * bw.z;
        float dtl = d1 * 0.5 + d2 * 0.32 + d3 * 0.18;
        diffuseColor.rgb *= 0.35 + 1.3 * dtl;
        vDtl = dtl;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Bump the surface from the detail noise so cliffs catch the sun.
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(vDtl) * r1 + dFdy(vDtl) * r2);
          normal = normalize(abs(det) * normal - 0.9 * grad);
        }`)
  }
  mat.customProgramCacheKey = () => 'sky-terrain'
  return mat
}

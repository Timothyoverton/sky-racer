// Turns the analytic world height into renderable terrain: square tiles, each
// at a resolution chosen from its distance to the flight line, with a skirt so
// differing resolutions never show cracks. Built asynchronously so the page
// stays responsive and can show a progress bar.
import * as THREE from 'three'
import { fbm, smooth } from './noise.js'

const TILE = 512
const MARGIN = 3200
const SKIRT = 60

const res = (d) => (d < 700 ? 5 : d < 1500 ? 16 : 64)

export function buildTileLayout(world) {
  const b = world.bounds
  const x0 = Math.floor((b.minX - MARGIN) / TILE), x1 = Math.ceil((b.maxX + MARGIN) / TILE)
  const z0 = Math.floor((b.minZ - MARGIN) / TILE), z1 = Math.ceil((b.maxZ + MARGIN) / TILE)
  const tiles = []
  for (let i = x0; i < x1; i++) {
    for (let j = z0; j < z1; j++) {
      const cx = (i + 0.5) * TILE, cz = (j + 0.5) * TILE
      const d = world.nearest(cx, cz).d
      tiles.push({ x: i * TILE, z: j * TILE, d, res: res(d) })
    }
  }
  return tiles.sort((a, c) => a.d - c.d)
}

function buildTile(world, palette, dust, tile) {
  const n = Math.round(TILE / tile.res), step = TILE / n, g = n + 3
  const H = new Float32Array(g * g)
  for (let i = 0; i < g; i++) {
    for (let j = 0; j < g; j++) H[i * g + j] = world.heightAt(tile.x + (i - 1) * step, tile.z + (j - 1) * step)
  }
  const pos = new Float32Array(g * g * 3), nor = new Float32Array(g * g * 3), col = new Float32Array(g * g * 3)
  const c = new THREE.Color()
  for (let i = 0; i < g; i++) {
    for (let j = 0; j < g; j++) {
      const ci = Math.min(n + 1, Math.max(1, i)), cj = Math.min(n + 1, Math.max(1, j))
      const skirt = ci !== i || cj !== j
      const h = H[ci * g + cj]
      const x = tile.x + (ci - 1) * step, z = tile.z + (cj - 1) * step
      let nx = (H[(ci - 1) * g + cj] - H[(ci + 1) * g + cj]) / (2 * step)
      let nz = (H[ci * g + cj - 1] - H[ci * g + cj + 1]) / (2 * step)
      const inv = 1 / Math.hypot(nx, 1, nz)
      nx *= inv; nz *= inv
      const ny = inv
      const v = (i * g + j) * 3
      pos[v] = x; pos[v + 1] = h - (skirt ? SKIRT : 0); pos[v + 2] = z
      nor[v] = nx; nor[v + 1] = ny; nor[v + 2] = nz

      // Rock strata by height (warped), darkened on cliffs, dusted on ledges.
      const band = h * 0.05 + 2.4 * fbm(x / 55, z / 55, 2)
      const bi = Math.floor(band), bf = band - bi
      const a = palette[((bi % palette.length) + palette.length) % palette.length]
      const b = palette[(((bi + 1) % palette.length) + palette.length) % palette.length]
      c.copy(a).lerp(b, smooth(0.3, 0.7, bf))
      c.multiplyScalar(1 - 0.28 * smooth(0.5, 0.85, 1 - ny))
      c.lerp(dust, 0.6 * smooth(0.88, 0.98, ny))
      col[v] = c.r; col[v + 1] = c.g; col[v + 2] = c.b
    }
  }
  const idx = new Uint32Array((g - 1) * (g - 1) * 6)
  let k = 0
  for (let i = 0; i < g - 1; i++) {
    for (let j = 0; j < g - 1; j++) {
      const a = i * g + j, b = a + 1, c2 = a + g, d = c2 + 1
      idx[k++] = a; idx[k++] = b; idx[k++] = c2
      idx[k++] = b; idx[k++] = d; idx[k++] = c2
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.setIndex(new THREE.BufferAttribute(idx, 1))
  geo.computeBoundingSphere()
  return geo
}

export async function buildTerrain(world, onProgress) {
  const T = world.track.terrain
  const palette = T.palette.map((h) => new THREE.Color(h))
  const dust = new THREE.Color(T.dust)
  const layout = buildTileLayout(world)
  const out = []
  let last = performance.now()
  for (let i = 0; i < layout.length; i++) {
    out.push({ geometry: buildTile(world, palette, dust, layout[i]), near: layout[i].d < 1500 })
    if (performance.now() - last > 30) {
      onProgress?.(i / layout.length)
      await new Promise((r) => setTimeout(r, 0))
      last = performance.now()
    }
  }
  onProgress?.(1)
  return out
}

// Turns the analytic world height into renderable terrain: square tiles, each
// at a resolution chosen from its distance to the flight line, with a skirt so
// differing resolutions never show cracks. Built asynchronously so the page
// stays responsive and can show a progress bar.
import * as THREE from 'three'
import { fbm, noise, smooth, clamp } from './noise.js'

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

const tmp = new THREE.Color()
// Alpine colouring: meadow on gentle low ground, bare rock on steep faces, scree
// at the wall foot, wet shore by the water, snow above the (wobbly) snow line.
function alpineColour(c, pal, x, z, h, u, slope, rv) {
  const A = pal.alpine
  c.multiplyScalar(0.9 + 0.2 * noise(x / 2.5, z / 2.5))
  const wob = (fbm(x / 110 + 3, z / 110 + 8, 2) - 0.5) * A.noise
  const grass = (1 - smooth(0.14, 0.4, slope)) * (1 - smooth(A.grassLine + wob, A.grassLine + wob + A.grassSoft, h))
  tmp.copy(pal.green).lerp(pal.dust, smooth(0.4, 0.62, fbm(x / 48, z / 48, 2)) * 0.8) // lush to dry patches
  tmp.lerp(A.tundra, smooth(A.grassLine - 90 + wob, A.grassLine + wob, h)) // thins to tundra with altitude
  tmp.multiplyScalar(0.85 + 0.3 * noise(x / 6, z / 6))
  c.lerp(tmp, grass * 0.93)
  const scree = smooth(0.0, 0.08, u) * (1 - smooth(0.25, 0.5, u)) * (1 - smooth(0.3, 0.55, slope))
  c.lerp(pal.talus, scree * 0.4 * (1 - grass))
  if (rv > 0) {
    c.lerp(pal.green, 0.4 * smooth(0.02, 0.12, rv) * (1 - smooth(0.25, 0.5, rv)))
    c.lerp(pal.wet, 0.8 * smooth(0.2, 0.6, rv))
  }
  const line = A.snowLine + wob * 1.2
  const snow = smooth(line, line + A.snowSoft, h + 25 * (noise(x / 30, z / 30) - 0.5)) * (1 - 0.88 * smooth(0.22, 0.5, slope))
  c.lerp(A.snow, snow * 0.97)
}

function buildTile(world, pal, tile) {
  const { palette, dust, talus, cap, wash, wet, green, alpine } = pal
  const n = Math.round(TILE / tile.res), step = TILE / n, g = n + 3
  const H = new Float32Array(g * g), U = new Float32Array(g * g), RVs = new Float32Array(g * g)
  for (let i = 0; i < g; i++) {
    for (let j = 0; j < g; j++) {
      H[i * g + j] = world.heightAt(tile.x + (i - 1) * step, tile.z + (j - 1) * step)
      U[i * g + j] = world.last.u
      RVs[i * g + j] = world.last.rv
    }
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

      // Rock strata by height (warped), with erosion streaks and fine mottling.
      const u = U[ci * g + cj], slope = 1 - ny
      const band = h * 0.05 + 2.4 * fbm(x / 55, z / 55, 2)
      const bi = Math.floor(band), bf = band - bi
      const a = palette[((bi % palette.length) + palette.length) % palette.length]
      const b = palette[(((bi + 1) % palette.length) + palette.length) % palette.length]
      c.copy(a).lerp(b, smooth(0.3, 0.7, bf))
      c.multiplyScalar(1 - 0.3 * smooth(0.35, 0.85, slope) * noise((x + z) * 0.2, h * 0.06))
      c.multiplyScalar(0.88 + 0.24 * noise(x / 2.5, z / 2.5))
      if (alpine) {
        alpineColour(c, pal, x, z, h, u, slope, RVs[ci * g + cj])
      } else {
      // Talus at the wall foot, sandy floor, darker dry-riverbed wash, pale caprock on the rim.
      const tal = smooth(0.01, 0.06, u) * (1 - smooth(0.14, 0.32, u)) * (1 - smooth(0.5, 0.8, slope))
      c.lerp(talus, tal * 0.75)
      const floorW = 1 - smooth(0, 0.03, u)
      const wsh = 1 - smooth(0, 0.05, Math.abs(fbm(x / 160, z / 160, 2) - 0.5))
      c.lerp(dust, floorW * 0.75).lerp(wash, floorW * wsh * 0.7)
      const rv = RVs[ci * g + cj]
      if (rv > 0) { // river: damp green fringe on the banks, wet dark sand below the waterline
        c.lerp(green, 0.5 * smooth(0.02, 0.12, rv) * (1 - smooth(0.25, 0.5, rv)))
        c.lerp(wet, 0.85 * smooth(0.2, 0.6, rv))
      }
      c.lerp(cap, smooth(0.95, 1, u) * smooth(0.85, 0.97, ny) * 0.75)
      c.lerp(dust, 0.45 * smooth(0.9, 0.985, ny) * (1 - floorW))
      }
      // Cheap ambient occlusion: concave creases and the foot of the walls.
      const lap = (H[(ci - 1) * g + cj] + H[(ci + 1) * g + cj] + H[ci * g + cj - 1] + H[ci * g + cj + 1] - 4 * h) / (step * step)
      c.multiplyScalar((1 - clamp(lap * 3, -0.12, 0.4)) * (0.8 + 0.2 * smooth(0, 0.2, u)))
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
  const pal = {
    palette: T.palette.map((h) => new THREE.Color(h)),
    dust: new THREE.Color(T.dust), talus: new THREE.Color(T.talus), cap: new THREE.Color(T.cap), wash: new THREE.Color(T.wash), wet: new THREE.Color(T.wet || T.wash), green: new THREE.Color(T.green || T.dust),
    alpine: T.alpine && { ...T.alpine, snow: new THREE.Color(T.alpine.snow), tundra: new THREE.Color(T.alpine.tundra) },
  }
  const layout = buildTileLayout(world)
  const out = []
  let last = performance.now()
  for (let i = 0; i < layout.length; i++) {
    out.push({ geometry: buildTile(world, pal, layout[i]), near: layout[i].d < 1500 })
    if (performance.now() - last > 30) {
      onProgress?.(i / layout.length)
      await new Promise((r) => setTimeout(r, 0))
      last = performance.now()
    }
  }
  onProgress?.(1)
  return out
}

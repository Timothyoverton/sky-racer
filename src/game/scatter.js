import { fbm } from './noise.js'

// Decides where props go: boulders, scrub, cacti and hoodoo spires, scattered in
// a strip along the flight line and filtered by the terrain (floor, ledge,
// slope). Pure data: positions, sizes, rotations, tints. Seeded, so identical
// every load. Rendering is Scatter.jsx (a handful of instanced meshes).
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function buildScatter(world) {
  const rnd = rng(20261212)
  const P = world.track.terrain.props || {}
  const out = { boulders: [], scrub: [], cacti: [], spires: [], trees: [], flowers: [] }

  const strip = (tries, lat, cap, list, accept) => {
    for (let i = 0; i < tries && list.length < cap; i++) {
      const { p, t } = world.pathAt(rnd())
      const hl = Math.hypot(t.x, t.z) || 1
      const off = (rnd() * 2 - 1) * lat
      const x = p.x + (-t.z / hl) * off, z = p.z + (t.x / hl) * off
      const h = world.heightAt(x, z)
      const u = world.last.u, rv = world.last.rv
      const sx = world.heightAt(x + 2, z) - h, sz = world.heightAt(x, z + 2) - h
      const slope = Math.hypot(sx, sz) / 2
      const item = accept({ x, z, h, u, rv, slope })
      if (item) list.push({ x, y: h, z, ry: rnd() * Math.PI * 2, tint: rnd(), ...item })
    }
  }

  // Boulders pile up at the wall foot and dot the floor.
  strip(9000, 330, 2600, out.boulders, ({ u, slope }) => {
    if (slope > 0.9) return null
    const foot = u > 0.005 && u < 0.35
    if (rnd() > (foot ? 0.8 : 0.1)) return null
    return { s: 0.7 + rnd() ** 3 * (foot ? 6.5 : 3), sink: 0.25 }
  })
  // Low desert scrub on the floor and ledges.
  strip(16000, 260, 4500, out.scrub, ({ u, rv, slope }) => {
    if (rv > 0.5 || u > 0.4 || slope > 0.5) return null
    const bank = rv > 0.02 // lush along the water
    if (rnd() > (bank ? 0.9 : 0.4)) return null
    return { s: (bank ? 1 : 0.6) + rnd() * 0.9, wet: bank }
  })
  // The odd tall cactus, floor only.
  strip(4000, 200, P.cacti ?? 220, out.cacti, ({ u, slope }) => {
    if (u > 0.12 || slope > 0.25 || rnd() > 0.14) return null
    return { s: 2.6 + rnd() * 3.4 }
  })
  // Hoodoo spires standing on the ledges.
  strip(12000, 380, P.spires ?? 150, out.spires, ({ u, slope }) => {
    if (u < 0.08 || u > 0.95 || slope > 0.6 || rnd() > 0.3) return null
    const s = 9 + rnd() * 16
    return { s, r: Math.max(3.2, s * (0.22 + rnd() * 0.12)) }
  })
  // Conifer forests: clumped by noise, on gentle ground below the tree line, thinning with height.
  if (P.trees) {
    strip(P.trees * 8, 430, P.trees, out.trees, ({ x, z, h, u, rv, slope }) => {
      if (rv > 0.15 || slope > 0.95 || h > P.treeLine) return null
      const patch = fbm(x / 95 + 7, z / 95 - 4, 3)
      const dens = (0.2 + 0.8 * smoothstep(0.38, 0.58, patch)) * (1 - smoothstep(P.treeLine - 90, P.treeLine, h))
      if (u < 0.01 && patch < 0.62) return null // keep the valley floor mostly open meadow
      if (rnd() > dens) return null
      return { s: 7 + rnd() ** 2 * 13, tall: 1.5 + rnd() * 0.9 }
    })
  }
  // Wildflowers dotting the meadows.
  if (P.flowers) {
    strip(P.flowers * 5, 260, P.flowers, out.flowers, ({ x, z, u, rv, slope }) => {
      if (u > 0.2 || slope > 0.3 || rv > 0.05) return null
      if (rnd() > 0.2 + 0.8 * smoothstep(0.5, 0.65, fbm(x / 30 + 2, z / 30 + 9, 2))) return null
      return { s: 0.35 + rnd() * 0.3, hue: Math.floor(rnd() * 4) }
    })
  }
  return out
}
const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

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
  const out = { boulders: [], scrub: [], cacti: [], spires: [] }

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
  strip(4000, 200, 220, out.cacti, ({ u, slope }) => {
    if (u > 0.12 || slope > 0.25 || rnd() > 0.14) return null
    return { s: 2.6 + rnd() * 3.4 }
  })
  // Hoodoo spires standing on the ledges.
  strip(12000, 380, 150, out.spires, ({ u, slope }) => {
    if (u < 0.08 || u > 0.95 || slope > 0.6 || rnd() > 0.3) return null
    const s = 9 + rnd() * 16
    return { s, r: Math.max(3.2, s * (0.22 + rnd() * 0.12)) }
  })
  return out
}

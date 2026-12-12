// Builds the queryable world for a track: flight-line spline, analytic terrain
// height, and the golden loops. Pure geometry (no rendering) so the headless
// sim and the renderer share exactly the same ground.
import * as THREE from 'three'
import { fbm, ridged, smooth, lerp } from './noise.js'
import { RING_KINDS } from './tracks.js'

const CELL_FINE = 128
const CELL_COARSE = 512
const STEP = 12 // metres between path samples

export function buildWorld(track) {
  const T = track.terrain
  const curve = new THREE.CatmullRomCurve3(track.points.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
  curve.arcLengthDivisions = 3000
  const length = curve.getLength()
  const n = Math.ceil(length / STEP)

  // Path samples + two spatial hashes (fine for near queries, coarse for far).
  const sx = new Float32Array(n + 1), sy = new Float32Array(n + 1), sz = new Float32Array(n + 1)
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n)
    sx[i] = p.x; sy[i] = p.y; sz[i] = p.z
  }
  const makeGrid = (cell, stride) => {
    const m = new Map()
    for (let i = 0; i <= n; i += stride) {
      const k = Math.floor(sx[i] / cell) * 8192 + Math.floor(sz[i] / cell)
      const a = m.get(k)
      if (a) a.push(i)
      else m.set(k, [i])
    }
    return { m, cell }
  }
  const fine = makeGrid(CELL_FINE, 1)
  const coarse = makeGrid(CELL_COARSE, 8)
  const search = (g, x, z, rad) => {
    const cx = Math.floor(x / g.cell), cz = Math.floor(z / g.cell)
    let best = -1, bd = Infinity
    for (let a = -rad; a <= rad; a++) {
      for (let b = -rad; b <= rad; b++) {
        const list = g.m.get((cx + a) * 8192 + (cz + b))
        if (!list) continue
        for (const i of list) {
          const d2 = (sx[i] - x) ** 2 + (sz[i] - z) ** 2
          if (d2 < bd) { bd = d2; best = i }
        }
      }
    }
    return { best, bd }
  }
  // Distance (m) from (x,z) to the flight line, and the line's height there.
  const far = { d: 4000, y: sy[0], s: 0, side: 0 }
  const seg = (i, x, z, out) => {
    const j = Math.min(n, Math.max(0, i))
    const k = Math.min(n, j + 1)
    const ax = sx[j], az = sz[j], bx = sx[k], bz = sz[k]
    const dx = bx - ax, dz = bz - az
    const l2 = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2))
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t))
    if (d < out.d) {
      out.d = d; out.y = sy[j] + (sy[k] - sy[j]) * t
      out.s = (j + t) * STEP // distance along the flight line
      out.side = (dx * (z - az) - dz * (x - ax)) / Math.sqrt(l2) // signed: positive = right of travel
    }
  }
  const hit = { d: 0, y: 0, s: 0, side: 0 }
  function nearest(x, z) {
    let r = search(fine, x, z, 3)
    if (r.best >= 0) {
      hit.d = Infinity
      seg(r.best - 1, x, z, hit)
      seg(r.best, x, z, hit)
      return hit
    }
    r = search(coarse, x, z, 3)
    if (r.best < 0) return far
    hit.d = Math.sqrt(r.bd); hit.y = sy[r.best]; hit.s = r.best * STEP; hit.side = 0
    return hit
  }

  const strataShape = (u) => {
    const k = u * T.strata
    const f = k - Math.floor(k)
    return (Math.floor(k) + smooth(0.55, 1, f)) / T.strata
  }

  const last = { u: 0, rv: 0 } // wallness (0 floor .. 1 rim) and river-ness of the most recent heightAt call

  // A river meanders across the canyon floor: lateral offset and width are functions
  // of distance along the flight line.
  const RV = T.river
  const riverOffset = (s) => (RV ? RV.amp * (0.7 * Math.sin(s / 430 + 1.3) + 0.3 * Math.sin(s / 180 + 0.4)) : 0)
  const riverWidth = (s) => {
    if (!RV) return 0
    let w = RV.width * (1 + 0.25 * Math.sin(s / 310 + 2))
    for (const [c, half, extra] of RV.lakes || []) w += extra * (1 - smooth(half * 0.35, half, Math.abs(s - c))) // lakes: the river swells
    return w
  }
  const waterLevel = (pathY) => pathY - T.floorDepth - 1

  function heightAt(x, z) {
    const nr = nearest(x, z)
    const farW = smooth(300, 1100, nr.d)
    const edge = (fbm(x / 70 + 11, z / 70 + 3, 2) - 0.5) * 2 * T.ragged
    const flute = (fbm(x / 22 + 5, z / 22 + 9, 2) - 0.5) * 2 * T.flute // fine vertical channels in the walls
    const d = nr.d + edge + flute
    // Plateau the canyon is cut into.
    const rimY = lerp(nr.y + T.rim, T.farBase, farW)
    const relief = T.relief * (0.4 + 0.6 * smooth(150, 600, nr.d))
    const m = fbm(x / T.scale, z / T.scale, 4)
    const rg = ridged(x / (T.scale * 0.55) + 31, z / (T.scale * 0.55) - 17, 3)
    let raw = rimY + relief * (m * 0.9 + rg * (T.ridge ?? 0.7) - (T.ridgeBias ?? 0.6))
    // Near the canyon the plateau never drops below the rim; far out it is free to.
    if (farW < 1) raw = Math.max(raw, nr.y + T.rim * 0.7 - 400 * farW)
    let floor = nr.y - T.floorDepth + (T.floorLift ?? 0) + (fbm(x / 120, z / 120, 3) - 0.5) * (T.floorNoise ?? 14)
    last.rv = 0
    if (RV) {
      // Banks never dip below the waterline; the channel is cut below it.
      const wl = waterLevel(nr.y)
      floor = Math.max(floor, wl + 0.7)
      const rd = Math.abs(nr.side - riverOffset(nr.s))
      const rv = 1 - smooth(riverWidth(nr.s) * 0.55, riverWidth(nr.s) + 12, rd)
      const rw = riverWidth(nr.s)
      const bed = RV.bed * Math.min(3.5, 1 + (rw - RV.width) / 18) // lakes run deeper
      floor = lerp(floor, wl - bed, rv * rv * (3 - 2 * rv))
      last.rv = rv
    }
    const u = smooth(T.halfWidth, T.halfWidth + T.wall, d)
    last.u = u
    const u2 = lerp(u, strataShape(u), T.terrace)
    return floor + (raw - floor) * u2
  }

  // Start pose and ring placement from the spline.
  const up = new THREE.Vector3(0, 1, 0)
  const poseAt = (u) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u)
    return { p, t }
  }
  const startPose = poseAt(0)
  const start = {
    x: startPose.p.x, y: startPose.p.y, z: startPose.p.z,
    psi: Math.atan2(-startPose.t.x, -startPose.t.z), theta: Math.asin(startPose.t.y),
  }

  const R = track.rings
  const rings = []
  const count = Math.floor((length - 60) / R.spacing)
  for (let i = 1; i <= count; i++) {
    const { p, t } = poseAt((i * R.spacing) / length)
    const right = new THREE.Vector3().crossVectors(t, up).normalize()
    const ph = i * R.phase
    const kind = i === count ? 'finish' : R.pattern[(i - 1) % R.pattern.length]
    const K = RING_KINDS[kind]
    p.addScaledVector(right, R.weave[0] * Math.sin(ph)).addScaledVector(up, R.weave[1] * Math.sin(ph * 0.7 + 1) + K.dy)
    rings.push({ x: p.x, y: p.y, z: p.z, nx: t.x, ny: t.y, nz: t.z, r: K.r, pts: K.pts, kind })
  }
  // Respawn pose for a ring: on the ring, heading along the flight line.
  const ringPose = (r) => ({
    x: r.x, y: r.y, z: r.z,
    psi: Math.atan2(-r.nx, -r.nz), theta: Math.max(-0.3, Math.min(0.3, Math.asin(r.ny))),
  })

  // Bounding box of everything worth rendering, for the tile builder.
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (let i = 0; i <= n; i++) {
    minX = Math.min(minX, sx[i]); maxX = Math.max(maxX, sx[i])
    minZ = Math.min(minZ, sz[i]); maxZ = Math.max(maxZ, sz[i])
  }

  return {
    track, length, start, rings, ringPose, heightAt, nearest, last,
    // River surface sample at distance s along the flight line (null if the course has none).
    riverAt: RV && ((s) => {
      const { p, t } = poseAt(Math.min(1, s / length))
      const hl = Math.hypot(t.x, t.z) || 1
      const c = riverOffset(s)
      return { x: p.x + (-t.z / hl) * c, z: p.z + (t.x / hl) * c, y: waterLevel(p.y), w: riverWidth(s) }
    }),
    bounds: { minX, maxX, minZ, maxZ },
    ceiling: Math.max(...track.points.map((p) => p[1])) + 380,
    pathAt: (u) => poseAt(u),
  }
}

// Procedural plane models. Local axes: nose toward -Z, up +Y, right wing +X.
//
// Frame-rate budget: each model is authored from many small parts, then every
// static part is merged by material (one mesh per distinct look, ~15 small draw
// calls and ~3–4k triangles per plane, against thousands for the terrain).
// Only the parts that animate stay separate: propeller(s), jet flame and
// navigation lights (see `userData`).
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// ---------- materials ----------
function makeMaterials(env) {
  const shared = { envMap: env, envMapIntensity: 1 }
  const paint = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.18, ...shared, ...o })
  const metal = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.95, ...shared, ...o })
  const matte = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...shared, ...o })
  const glass = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#0e1f33', roughness: 0.04, metalness: 0.6, clearcoat: 1, transparent: true, opacity: 0.82, ...shared, envMapIntensity: 1.6, ...o })
  const decal = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  // One material per distinct look, so the static-mesh merge collapses to a few draw calls.
  const memo = (fn) => { const c = new Map(); return (...a) => { const k = JSON.stringify(a); if (!c.has(k)) c.set(k, fn(...a)); return c.get(k) } }
  return { paint: memo(paint), metal: memo(metal), matte: memo(matte), glass: memo(glass), decal: memo(decal) }
}

// ---------- geometry helpers (all return BufferGeometry or Mesh) ----------
const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  return m
}
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z)

// Body of revolution along Z from [radius, z] pairs (nose at negative z).
function lathe(profile, mat, seg = 36) {
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, -z)), seg)
  g.rotateX(-Math.PI / 2)
  return mesh(g, mat)
}

// Rod between two points.
function rod(a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b)
  const dir = B.clone().sub(A)
  const m = mesh(new THREE.CylinderGeometry(r, r, dir.length(), 6), mat)
  m.position.copy(A).addScaledVector(dir, 0.5)
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
  return m
}

// Extruded flat outline [x, z] points, right side; returns both sides.
function wingFromOutline(points, thick, mat, y = 0) {
  const group = new THREE.Group()
  for (const side of [1, -1]) {
    const pts = side === 1 ? points : points.map(([x, z]) => [-x, z]).reverse()
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.35, bevelSize: thick * 0.35, bevelSegments: 1 })
    g.rotateX(Math.PI / 2) // shape y -> +z, depth -> -y
    g.translate(0, thick / 2, 0)
    group.add(mesh(g, mat))
  }
  group.position.y = y
  return group
}

// Straight taper with a rounded tip: root leading/trailing edge z -> tip leading/trailing edge z.
function taperedWing({ span, le0, te0, le1, te1 }, thick, mat, y) {
  const rz = (te1 - le1) / 2, rx = (te1 - le1) * 0.45, cx = span - rx, cz = (le1 + te1) / 2
  const pts = [[0, le0], [cx, le1]]
  for (let i = 1; i < 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * Math.PI
    pts.push([cx + rx * Math.cos(a), cz + rz * Math.sin(a)])
  }
  pts.push([cx, te1], [0, te0])
  return wingFromOutline(pts, thick, mat, y)
}

// Vertical fin from [z, y] outline, centred on x = 0.
function fin(points, thick, mat, x = 0) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: thick * 0.3, bevelSegments: 1 })
  g.rotateY(-Math.PI / 2) // shape x -> world z, depth -> -x
  g.translate(thick / 2 + x, 0, 0)
  return mesh(g, mat)
}

function tire(x, y, z, r, width, tireMat, hubMat) {
  const g = new THREE.Group()
  const t = new THREE.CylinderGeometry(r, r, width, 24); t.rotateZ(Math.PI / 2)
  g.add(mesh(t, tireMat))
  const h = new THREE.CylinderGeometry(r * 0.55, r * 0.55, width * 1.05, 16); h.rotateZ(Math.PI / 2)
  g.add(mesh(h, hubMat))
  g.position.set(x, y, z)
  return g
}

// Flat roundel facing up (+Y) or sideways (axis 'x').
function roundel(x, y, z, r, colors, mats, facing = 'up') {
  const g = new THREE.Group()
  colors.forEach((c, i) => {
    const d = new THREE.CircleGeometry(r * (1 - i / colors.length), 28)
    d.rotateX(-Math.PI / 2)
    g.add(mesh(d, mats.decal(c), 0, i * 0.004, 0))
  })
  g.position.set(x, y, z)
  if (facing === 'side') g.rotation.z = -Math.PI / 2
  return g
}

// Propeller: blades + spinner + faint disc for blur. Kept separate so it can spin.
function propeller(blades, length, bladeMat, spinnerMat, z, spinnerLen = 0.7) {
  const p = new THREE.Group()
  const L = length
  const outline = new THREE.Shape([
    new THREE.Vector2(-0.07, 0.15), new THREE.Vector2(0.07, 0.15), new THREE.Vector2(0.15, L * 0.55),
    new THREE.Vector2(0.11, L), new THREE.Vector2(0, L + 0.05), new THREE.Vector2(-0.11, L), new THREE.Vector2(-0.15, L * 0.55),
  ])
  const bladeGeo = new THREE.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: false })
  for (let i = 0; i < blades; i++) {
    const b = mesh(bladeGeo, bladeMat)
    b.rotation.z = (i / blades) * Math.PI * 2
    p.add(b)
  }
  const cone = new THREE.ConeGeometry(0.26, spinnerLen, 20); cone.rotateX(-Math.PI / 2)
  p.add(mesh(cone, spinnerMat, 0, 0, -spinnerLen / 2 + 0.02))
  const disc = mesh(new THREE.CircleGeometry(L, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }))
  p.add(disc)
  p.position.z = z
  p.userData.keep = true
  return p
}

// Navigation lights, kept separate so they can blink.
function navLight(x, y, z, color) {
  const m = mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3), toneMapped: false }), x, y, z)
  m.userData.keep = true
  return m
}

// ---------- models ----------
function biplane(M) {
  const g = new THREE.Group()
  const red = M.paint('#b3241c'), cream = M.paint('#eadfc2', { clearcoat: 0.3 }), dark = M.matte('#1d1f23'), steel = M.metal('#8b8e93')
  const wood = M.matte('#8a5a2b'), skin = M.matte('#d9a583'), leather = M.matte('#4a2f1c'), glass = M.glass({ opacity: 0.4 })

  g.add(lathe([[0, -3.3], [0.3, -3.28], [0.62, -3.15], [0.68, -2.6], [0.62, -1.9], [0.6, -0.8], [0.55, 0.6], [0.42, 1.8], [0.26, 2.9], [0.1, 3.5], [0, 3.6]], red, 40))
  g.add(mesh(new THREE.TorusGeometry(0.66, 0.06, 10, 36), steel, 0, 0, -3.1))
  for (const s of [-1, 1]) g.add(rod([s * 0.66, -0.15, -2.4], [s * 0.7, -0.35, -1.6], 0.055, steel)) // exhaust stubs
  // Cockpit tub, headrest, pilot, windscreen.
  g.add(box(0.7, 0.22, 1.1, dark, 0, 0.58, 0.05))
  g.add(mesh(new THREE.SphereGeometry(0.2, 14, 10), skin, 0, 0.88, 0.1))
  g.add(mesh(new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), leather, 0, 0.91, 0.1))
  g.add(box(0.36, 0.05, 0.05, glass, 0, 0.9, -0.1)) // goggles
  const head = mesh(new THREE.SphereGeometry(0.3, 12, 8), red, 0, 0.62, 0.95); head.scale.set(0.9, 0.8, 1.7); g.add(head)
  const wind = box(0.62, 0.32, 0.04, glass, 0, 0.82, -0.6); wind.rotation.x = -0.5; g.add(wind)

  g.add(taperedWing({ span: 4.1, le0: -0.65, te0: 0.95, le1: -0.5, te1: 0.75 }, 0.13, cream, 1.2))
  g.add(taperedWing({ span: 3.8, le0: -0.55, te0: 0.85, le1: -0.42, te1: 0.65 }, 0.13, cream, -0.35))
  // Struts and flying wires.
  for (const x of [1.9, 3.4]) for (const s of [-1, 1]) {
    g.add(rod([s * x, 1.2, -0.2], [s * x, -0.3, -0.1], 0.04, dark))
    g.add(rod([s * x, 1.2, 0.55], [s * x, -0.3, 0.45], 0.04, dark))
  }
  for (const s of [-1, 1]) {
    g.add(rod([s * 1.9, 1.2, 0.2], [s * 3.4, -0.3, 0.2], 0.012, steel))
    g.add(rod([s * 3.4, 1.2, 0.2], [s * 1.9, -0.3, 0.2], 0.012, steel))
    g.add(rod([s * 0.35, 0.55, -0.3], [s * 1.9, 1.15, -0.2], 0.04, dark)) // cabane
    g.add(rod([s * 0.35, 0.55, 0.5], [s * 1.9, 1.15, 0.5], 0.04, dark))
  }
  // Roundels on the upper wing, tail fin stripes.
  for (const s of [-1, 1]) g.add(roundel(s * 2.7, 1.3, 0.1, 0.5, ['#1d3f91', '#f4f1ea', '#c2251d'], M))
  const tailplane = taperedWing({ span: 1.7, le0: 0, te0: 1.2, le1: 0.15, te1: 0.95 }, 0.09, cream, 0.12)
  tailplane.position.z = 2.45
  g.add(tailplane)
  g.add(fin([[2.2, 0.1], [2.55, 1.35], [3.45, 1.25], [3.7, 0.1]], 0.1, red))
  g.add(fin([[3.0, 0.15], [3.15, 1.2], [3.45, 1.25], [3.7, 0.1]], 0.12, cream))
  g.add(rod([0, -0.1, 3.4], [0, -0.55, 3.75], 0.04, dark)) // tail skid
  // Landing gear.
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.45, -0.3, -1.4], [s * 0.95, -0.95, -1.15], 0.05, dark))
    g.add(rod([s * 0.45, -0.3, -0.9], [s * 0.95, -0.95, -1.15], 0.05, dark))
    g.add(tire(s * 0.95, -0.98, -1.15, 0.4, 0.2, dark, cream))
  }
  g.add(rod([-0.95, -0.98, -1.15], [0.95, -0.98, -1.15], 0.035, dark))
  const prop = propeller(2, 1.55, wood, steel, -3.45, 0.55)
  g.add(prop)
  g.userData.spin = [prop]
  g.userData.nav = [navLight(-4.15, 1.2, 0.1, '#ff2a2a'), navLight(4.15, 1.2, 0.1, '#22ff66')]
  g.add(...g.userData.nav)
  return g
}

function stunt(M) {
  const g = new THREE.Group()
  const yellow = M.paint('#f2b61e'), blue = M.paint('#1b3f8f'), white = M.paint('#f4f4f2'), dark = M.matte('#1a1c20'), carbon = M.matte('#24262b', { roughness: 0.4 })
  const steel = M.metal('#9a9da3'), glass = M.glass()

  g.add(lathe([[0, -3.35], [0.34, -3.3], [0.52, -2.8], [0.6, -1.9], [0.6, -0.6], [0.52, 0.9], [0.34, 2.4], [0.15, 3.3], [0.05, 3.6], [0, 3.65]], yellow, 40))
  g.add(lathe([[0.3, -3.3], [0.5, -3.1], [0.56, -2.8], [0.5, -2.7], [0.3, -3.2]], blue, 24)) // cowl band
  // Canopy bubble and frame.
  const canopy = mesh(new THREE.SphereGeometry(0.5, 24, 16), glass, 0, 0.5, -0.3); canopy.scale.set(0.85, 0.75, 2.0); g.add(canopy)
  g.add(box(0.05, 0.06, 1.8, carbon, 0, 0.95, -0.3))
  g.add(mesh(new THREE.SphereGeometry(0.17, 12, 10), white, 0, 0.62, -0.25)) // helmet
  g.add(taperedWing({ span: 3.75, le0: -0.85, te0: 0.85, le1: -0.45, te1: 0.45 }, 0.15, yellow, -0.15))
  for (const s of [-1, 1]) {
    g.add(box(0.5, 0.17, 0.62, blue, s * 3.55, -0.15, 0.0)) // wingtip caps
    g.add(box(0.3, 0.02, 1.2, white, s * 1.9, -0.06, 0.05)) // wing stripe
  }
  // Racing stripe down the spine.
  g.add(box(0.14, 0.03, 2.4, blue, 0, 0.6, 1.4))
  const tailplane = taperedWing({ span: 1.75, le0: 0, te0: 1.15, le1: 0.4, te1: 0.95 }, 0.09, yellow, 0.12)
  tailplane.position.z = 2.55
  g.add(tailplane)
  g.add(fin([[2.2, 0.15], [2.9, 1.5], [3.5, 1.45], [3.65, 0.15]], 0.11, blue))
  // Exhaust and spats.
  for (const s of [-1, 1]) {
    g.add(rod([s * 0.5, -0.25, -2.6], [s * 0.62, -0.45, -1.7], 0.06, steel))
    g.add(rod([s * 0.5, -0.3, -0.7], [s * 0.85, -0.85, -0.55], 0.06, dark))
    const spat = mesh(new THREE.SphereGeometry(0.4, 16, 12), yellow, s * 0.9, -1.0, -0.55); spat.scale.set(0.5, 1, 1.5); g.add(spat)
  }
  const prop = propeller(3, 1.4, carbon, blue, -3.55, 0.75)
  g.add(prop)
  g.userData.spin = [prop]
  g.userData.nav = [navLight(-3.8, -0.15, -0.05, '#ff2a2a'), navLight(3.8, -0.15, -0.05, '#22ff66')]
  g.add(...g.userData.nav)
  return g
}

function jet(M) {
  const g = new THREE.Group()
  const hull = M.paint('#8591a0', { metalness: 0.5, roughness: 0.32 }), dark = M.matte('#23272d', { roughness: 0.5 }), accent = M.paint('#c8372d')
  const steel = M.metal('#6f7780'), glass = M.glass({ color: '#12263f' }), white = M.paint('#dfe3e8')

  g.add(lathe([[0, -5.7], [0.16, -5.45], [0.4, -4.6], [0.62, -3.4], [0.78, -1.8], [0.88, 0.2], [0.86, 2.4], [0.72, 4.0], [0.56, 4.9], [0.52, 5.2], [0, 5.2]], hull, 40))
  g.add(lathe([[0.17, -5.75], [0.17, -5.4], [0, -5.4]], dark, 12)) // radome tip
  const canopy = mesh(new THREE.SphereGeometry(0.52, 28, 18), glass, 0, 0.62, -1.9); canopy.scale.set(0.78, 0.72, 2.6); g.add(canopy)
  // Intakes along the sides.
  for (const s of [-1, 1]) {
    g.add(box(0.5, 0.55, 1.9, hull, s * 0.95, -0.05, -1.3))
    const mouth = mesh(new THREE.CircleGeometry(0.22, 16), dark, s * 0.95, -0.05, -2.26); mouth.scale.set(1, 1.1, 1); mouth.rotation.y = Math.PI; g.add(mouth)
  }
  // Main wings and stabilators.
  g.add(wingFromOutline([[0.7, -0.7], [4.95, 2.7], [4.95, 3.4], [1.0, 3.45]], 0.16, hull, -0.1))
  g.add(wingFromOutline([[0.5, 3.2], [2.4, 4.5], [2.4, 5.0], [0.6, 4.7]], 0.12, hull, 0))
  for (const s of [-1, 1]) {
    // Wingtip missiles.
    const mis = new THREE.CylinderGeometry(0.1, 0.1, 2.2, 10); mis.rotateX(Math.PI / 2)
    g.add(mesh(mis, white, s * 5.1, -0.15, 2.1))
    const nose = new THREE.ConeGeometry(0.1, 0.4, 10); nose.rotateX(-Math.PI / 2)
    g.add(mesh(nose, dark, s * 5.1, -0.15, 0.8))
    // Twin canted fins with red tips.
    const f = fin([[3.0, 0.1], [4.1, 2.3], [4.7, 2.3], [5.1, 0.1]], 0.09, hull, 0); f.position.x = s * 0.78; f.rotation.z = -s * 0.3; g.add(f)
    const tip = fin([[3.95, 1.9], [4.1, 2.3], [4.7, 2.3], [4.8, 1.9]], 0.1, accent, 0); tip.position.x = s * 0.78; tip.rotation.z = -s * 0.3; g.add(tip)
    g.add(roundel(s * 3.3, -0.0, 2.2, 0.42, ['#c2251d', '#dfe3e8', '#2c3138'], M))
  }
  g.add(box(0.12, 0.03, 4.6, accent, 0, 0.88, 2.2)) // spine stripe
  // Nozzle.
  g.add(lathe([[0.62, 5.0], [0.6, 5.5], [0.5, 5.6], [0.45, 5.45], [0.5, 5.0]], steel, 24))
  g.add(mesh(new THREE.CircleGeometry(0.46, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.8, 0.25), toneMapped: false }), 0, 0, 5.55))
  const flame = new THREE.Group()
  const outer = new THREE.ConeGeometry(0.42, 3.4, 18); outer.rotateX(Math.PI / 2); outer.translate(0, 0, 1.7)
  const inner = new THREE.ConeGeometry(0.22, 2.0, 14); inner.rotateX(Math.PI / 2); inner.translate(0, 0, 1.0)
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }
  flame.add(mesh(outer, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.0, 0.25), opacity: 0.7, ...add })))
  flame.add(mesh(inner, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.6, 3.0), opacity: 0.9, ...add })))
  flame.position.z = 5.55
  flame.userData.keep = true
  g.add(flame)
  g.userData.flame = flame
  g.userData.spin = []
  g.userData.nav = [navLight(-5.05, -0.1, 3.4, '#ff2a2a'), navLight(5.05, -0.1, 3.4, '#22ff66'), navLight(0, 2.4, 4.9, '#ffffff')]
  g.add(...g.userData.nav)
  return g
}

const builders = { biplane, stunt, jet }
const SCALES = { jet: 0.85 } // the jet is authored large; keep it in proportion to the others

// Merge every static mesh by material; animated parts (userData.keep) stay as-is.
function mergeStatic(root) {
  root.updateMatrixWorld(true)
  const byMat = new Map()
  const kept = []
  const walk = (o) => {
    if (o.userData.keep) { kept.push(o); return }
    if (o.isMesh) {
      const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone())
      geo.applyMatrix4(o.matrixWorld)
      if (geo.attributes.uv === undefined) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2))
      const list = byMat.get(o.material) ?? []
      list.push(geo)
      byMat.set(o.material, list)
      return
    }
    for (const c of o.children.slice()) walk(c)
  }
  walk(root)
  const out = new THREE.Group()
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos, false)
    const m = new THREE.Mesh(merged, mat)
    m.castShadow = true
    m.receiveShadow = true
    out.add(m)
  }
  for (const k of kept) { k.parent?.remove(k); out.add(k) }
  Object.assign(out.userData, root.userData)
  return out
}

export function buildPlaneModel(id, env) {
  const M = makeMaterials(env)
  const model = mergeStatic(builders[id](M))
  model.scale.setScalar(SCALES[id] ?? 1)
  return model
}

// Wingtip positions for vapour trails (local space).
export const WINGTIPS = { biplane: 4.1, stunt: 3.75, jet: 5.0 * SCALES.jet }

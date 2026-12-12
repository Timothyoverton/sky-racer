// Procedural plane models. Local axes: nose toward -Z, up +Y, right wing +X.
// Each returns a Group; `userData.spin` lists propellers, `userData.flame` a jet glow.
import * as THREE from 'three'

const mat = (color, roughness = 0.5, metalness = 0.1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })

const box = (w, h, d, m, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
  o.position.set(x, y, z)
  return o
}

// Capsule fuselage lying along Z.
const fuselage = (radius, length, m, z = 0) => {
  const g = new THREE.CapsuleGeometry(radius, length, 8, 24)
  g.rotateX(Math.PI / 2)
  const o = new THREE.Mesh(g, m)
  o.position.z = z
  return o
}

// Flat wing from an outline of [x, z] points (right side), mirrored to the left.
function wingPair(points, thick, m, y = 0) {
  const group = new THREE.Group()
  for (const side of [1, -1]) {
    const pts = side === 1 ? points : points.map(([x, z]) => [-x, z]).reverse()
    const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))
    const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false })
    g.rotateX(Math.PI / 2) // shape y -> +z, depth -> -y
    g.translate(0, thick / 2, 0)
    group.add(new THREE.Mesh(g, m))
  }
  group.position.y = y
  return group
}

function propeller(blades, length, m, z) {
  const p = new THREE.Group()
  for (let i = 0; i < blades; i++) {
    const b = box(0.2, length, 0.07, m)
    b.position.y = length / 2 - 0.05
    const arm = new THREE.Group()
    arm.add(b)
    arm.rotation.z = (i / blades) * Math.PI * 2
    p.add(arm)
  }
  p.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), mat('#b9bcc0', 0.3, 0.9)))
  p.position.z = z
  return p
}

function wheel(x, y, z, r, m) {
  const g = new THREE.CylinderGeometry(r, r, r * 0.55, 20)
  g.rotateZ(Math.PI / 2)
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  return o
}

function biplane() {
  const g = new THREE.Group()
  const red = mat('#b3241c', 0.4, 0.15), cream = mat('#eadfc2', 0.6, 0), dark = mat('#222428', 0.7, 0.2)
  const metal = mat('#8b8e93', 0.3, 0.9)
  g.add(fuselage(0.55, 4.0, red))
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.6, 0.9, 28).rotateX(Math.PI / 2), metal)).position.z = -2.95
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), dark)
  cockpit.scale.set(0.9, 0.5, 1.5); cockpit.position.set(0, 0.5, 0.3)
  g.add(cockpit)
  const upper = [[0, -0.6], [4.1, -0.5], [4.15, 0.8], [0, 1.0]]
  const lower = [[0, -0.5], [3.8, -0.4], [3.85, 0.7], [0, 0.9]]
  g.add(wingPair(upper, 0.14, cream, 1.2))
  g.add(wingPair(lower, 0.14, cream, -0.35))
  for (const x of [-3.2, -1.6, 1.6, 3.2]) {
    g.add(box(0.07, 1.55, 0.07, dark, x, 0.42, 0.1))
    g.add(box(0.05, 1.6, 0.05, dark, x, 0.42, -0.25)).rotation.x = 0.0
  }
  g.add(wingPair([[0, 0], [1.6, 0.2], [1.55, 1.0], [0, 1.2]], 0.1, cream, 0.05)).position.z = 2.5
  g.add(box(0.1, 1.2, 1.3, red, 0, 0.7, 2.9))
  for (const s of [-1, 1]) {
    g.add(box(0.07, 0.9, 0.07, dark, s * 0.75, -0.5, -1.1)).rotation.z = s * 0.35
    g.add(wheel(s * 0.9, -0.95, -1.2, 0.38, dark))
  }
  const prop = propeller(2, 1.55, dark, -3.45)
  prop.scale.setScalar(1.0)
  g.add(prop)
  g.userData.spin = [prop]
  return g
}

function stunt() {
  const g = new THREE.Group()
  const yellow = mat('#f2b61e', 0.35, 0.2), blue = mat('#1b3f8f', 0.4, 0.2), dark = mat('#1d1f24', 0.6, 0.3)
  const glass = mat('#18304f', 0.08, 0.9)
  g.add(fuselage(0.5, 4.4, yellow))
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), glass)
  canopy.scale.set(0.85, 0.7, 1.9); canopy.position.set(0, 0.5, -0.2)
  g.add(canopy)
  g.add(wingPair([[0, -0.9], [3.75, -0.2], [3.75, 0.5], [0, 0.9]], 0.16, yellow, -0.15))
  for (const s of [-1, 1]) g.add(box(0.5, 0.17, 0.74, blue, s * 3.55, -0.15, 0.15))
  g.add(wingPair([[0, 0], [1.7, 0.5], [1.7, 1.0], [0, 1.2]], 0.1, yellow, 0.1)).position.z = 2.7
  g.add(box(0.1, 1.3, 1.4, blue, 0, 0.7, 2.95)).rotation.x = -0.18
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.8, 24).rotateX(-Math.PI / 2), blue)
  cone.position.z = -3.0
  g.add(cone)
  for (const s of [-1, 1]) {
    g.add(box(0.1, 0.8, 0.5, dark, s * 0.8, -0.65, -0.6)).rotation.z = s * 0.25
    g.add(wheel(s * 0.95, -1.0, -0.6, 0.32, dark))
  }
  const prop = propeller(3, 1.4, dark, -3.45)
  g.add(prop)
  g.userData.spin = [prop]
  return g
}

function jet() {
  const g = new THREE.Group()
  const hull = mat('#7a8591', 0.35, 0.7), dark = mat('#2a2f36', 0.5, 0.6), glass = mat('#14263f', 0.05, 0.95)
  const accent = mat('#c8372d', 0.45, 0.3)
  const profile = [[0, -5], [0.5, -4.9], [0.85, -3.6], [0.95, -1], [0.85, 1.6], [0.55, 3.6], [0.22, 4.8], [0, 5.5]]
  const body = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28)
  body.rotateX(-Math.PI / 2)
  g.add(new THREE.Mesh(body, hull))
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), glass)
  canopy.scale.set(0.8, 0.7, 2.3); canopy.position.set(0, 0.6, -1.7)
  g.add(canopy)
  g.add(wingPair([[0.6, -0.8], [5.0, 2.3], [5.0, 3.1], [0.9, 3.2]], 0.16, hull, -0.1))
  g.add(wingPair([[0.5, 3.2], [2.3, 4.4], [2.3, 4.9], [0.6, 4.6]], 0.12, hull, 0))
  for (const s of [-1, 1]) {
    g.add(box(0.09, 1.9, 1.7, accent, s * 0.75, 1.0, 3.9)).rotation.z = -s * 0.28
    g.add(box(0.5, 0.45, 1.8, dark, s * 0.95, 0.0, -1.5))
  }
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 20).rotateX(Math.PI / 2), dark)
  nozzle.position.z = 5.1
  g.add(nozzle)
  const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.1, 0.35), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 3.2, 16).rotateX(Math.PI / 2), flameMat)
  flame.position.z = 6.7
  g.add(flame)
  g.userData.flame = flame
  g.userData.spin = []
  return g
}

const builders = { biplane, stunt, jet }

export function buildPlaneModel(id) {
  const g = builders[id]()
  g.traverse((o) => { if (o.isMesh && o !== g.userData.flame) { o.castShadow = true; o.receiveShadow = true } })
  return g
}

// Wingtip positions for vapour trails (local space).
export const WINGTIPS = { biplane: 4.1, stunt: 3.75, jet: 5.0 }

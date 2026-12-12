// Props from scatter.js as four instanced meshes (one draw call each). Only the
// big rocks and spires cast shadows; scrub and cacti just receive them.
import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { noise } from '../game/noise.js'
import { rt } from '../game/runtime.js'

const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n }

// Lumpy rock: displaced icosphere, flat shaded.
function rockGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 1)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.45 * noise(p.getX(i) * 1.7 + 4, p.getZ(i) * 1.7 + p.getY(i) * 1.3)
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k)
  }
  return flat(g)
}

// Mushroom-capped hoodoo, unit height, lumpy.
function spireGeometry() {
  const prof = [[1, 0], [0.8, 0.12], [0.6, 0.4], [0.5, 0.62], [0.58, 0.8], [0.95, 0.9], [0.9, 0.96], [0.35, 1], [0, 1.02]]
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 9, 0, Math.PI * 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.85 + 0.3 * noise(p.getX(i) * 2.2 + 8, p.getY(i) * 6 + p.getZ(i) * 2.2)
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k)
  }
  return flat(g)
}

function scrubGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0)
  g.scale(1, 0.55, 1)
  g.translate(0, 0.25, 0)
  return flat(g)
}

// Saguaro-style cactus, unit height.
function cactusGeometry() {
  const cyl = (r0, r1, h, x, y, z, rotZ = 0) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 7, 1).toNonIndexed()
    g.rotateZ(rotZ)
    g.translate(x, y, z)
    return g
  }
  return mergeGeometries([
    cyl(0.07, 0.09, 1, 0, 0.5, 0),
    cyl(0.05, 0.05, 0.3, 0.2, 0.55, 0, Math.PI / 2), cyl(0.05, 0.05, 0.3, 0.32, 0.7, 0),
    cyl(0.05, 0.05, 0.26, -0.18, 0.4, 0, Math.PI / 2), cyl(0.05, 0.05, 0.26, -0.3, 0.52, 0),
  ], false)
}

// Conifer, unit radius scale: trunk plus three stacked cones, vertex-coloured so one
// instanced mesh carries both (instance colour then tints the whole tree).
function pineGeometry() {
  const cone = (r, h, y, shade) => {
    const g = new THREE.ConeGeometry(r, h, 7, 1).toNonIndexed()
    g.translate(0, y + h / 2, 0)
    return paint(g, shade)
  }
  const paint = (g, [r, gr, b]) => {
    const a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) { a[i] = r; a[i + 1] = gr; a[i + 2] = b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    return g
  }
  const trunk = paint(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 5).toNonIndexed().translate(0, 0.15, 0), [0.28, 0.2, 0.14])
  return flat(mergeGeometries([trunk, cone(0.46, 0.5, 0.14, [0.5, 0.75, 0.55]), cone(0.36, 0.45, 0.4, [0.62, 0.9, 0.66]), cone(0.24, 0.42, 0.66, [0.78, 1, 0.8])], false))
}

const dummy = new THREE.Object3D()
const col = new THREE.Color()

function fill(mesh, items, place, color) {
  items.forEach((it, i) => {
    place(dummy, it)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
    mesh.setColorAt(i, color(it, col))
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

export default function Scatter() {
  const parts = useMemo(() => {
    const sc = rt.scatter
    const T = rt.world.track.terrain
    const rock = T.palette.map((c) => new THREE.Color(c))
    const mat = (o = {}) => new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, flatShading: true, ...o })
    const mk = (geo, n, material, shadow) => {
      const m = new THREE.InstancedMesh(geo, material, n)
      m.castShadow = shadow
      m.receiveShadow = true
      return m
    }
    const boulders = mk(rockGeometry(), sc.boulders.length, mat(), true)
    fill(boulders, sc.boulders, (d, it) => { d.position.set(it.x, it.y - it.s * it.sink, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.s, it.s * (0.7 + 0.4 * it.tint), it.s * 1.15) },
      (it, c) => c.copy(rock[Math.floor(it.tint * 5) % rock.length]).multiplyScalar(0.7 + 0.35 * it.tint))
    const scrub = mk(scrubGeometry(), sc.scrub.length, mat(), false)
    fill(scrub, sc.scrub, (d, it) => { d.position.set(it.x, it.y - 0.1, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.s * 1.3, it.s, it.s * 1.3) },
      (it, c) => (T.scrubColors ? c.set(T.scrubColors[Math.floor(it.tint * 3) % 3]) : c.set(it.wet ? '#4f8a3a' : it.tint < 0.55 ? '#6f7d3c' : '#9a8a52')).multiplyScalar(0.75 + 0.5 * it.tint))
    const cacti = mk(cactusGeometry(), sc.cacti.length, mat({ color: '#ffffff' }), true)
    fill(cacti, sc.cacti, (d, it) => { d.position.set(it.x, it.y - 0.1, it.z); d.rotation.set(0, it.ry, 0); d.scale.setScalar(it.s) },
      (it, c) => c.set('#5d8040').multiplyScalar(0.8 + 0.4 * it.tint))
    const spires = mk(spireGeometry(), sc.spires.length, mat(), true)
    fill(spires, sc.spires, (d, it) => { d.position.set(it.x, it.y - 1, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.r, it.s, it.r) },
      (it, c) => c.copy(rock[1 + Math.floor(it.tint * 3)]).multiplyScalar(0.85))
    const parts = [boulders, scrub, cacti, spires]
    if (sc.trees.length) {
      const trees = mk(pineGeometry(), sc.trees.length, mat({ vertexColors: true, flatShading: true }), true)
      fill(trees, sc.trees, (d, it) => { d.position.set(it.x, it.y - 0.3, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.s * 0.5, it.s * it.tall * 0.5, it.s * 0.5) },
        (it, c) => c.set('#3d7a3a').lerp(new THREE.Color('#2a5a34'), it.tint).multiplyScalar(0.8 + 0.4 * it.tint))
      parts.push(trees)
    }
    if (sc.flowers.length) {
      const palette = ['#ffffff', '#ffd84a', '#b58cf0', '#ff8fb3'].map((h) => new THREE.Color(h))
      const geo = new THREE.IcosahedronGeometry(1, 0)
      const flowers = mk(geo, sc.flowers.length, new THREE.MeshStandardMaterial({ roughness: 0.8, emissive: '#222222' }), false)
      fill(flowers, sc.flowers, (d, it) => { d.position.set(it.x, it.y + 0.15, it.z); d.rotation.set(0, it.ry, 0); d.scale.set(it.s * 1.6, it.s * 0.7, it.s * 1.6) },
        (it, c) => c.copy(palette[it.hue]))
      parts.push(flowers)
    }
    return parts
  }, [])
  return <group>{parts.map((m, i) => <primitive key={i} object={m} />)}</group>
}

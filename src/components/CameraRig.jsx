// Chase camera: trails the plane's smoothed heading, rolls a little into turns,
// widens the field of view with speed and never dips under the terrain.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { rt } from '../game/runtime.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export default function CameraRig() {
  const cam = useRef({ yaw: 0, pitch: 0, roll: 0, init: false })

  useFrame((state, dt) => {
    const s = rt.sim
    if (!s) return
    const c = cam.current, p = rt.pose
    const camera = state.camera
    if (!c.init || s.status === 'ready') {
      c.yaw = p.psi; c.pitch = p.theta * 0.5; c.roll = p.phi * 0.3; c.init = true
    }
    const a = 1 - Math.exp(-4.5 * Math.min(dt, 0.1))
    c.yaw += wrap(p.psi - c.yaw) * a
    c.pitch += (p.theta * 0.55 - c.pitch) * a
    c.roll += (p.phi * 0.3 - c.roll) * a

    const speedT = Math.min(1, (s.v - s.plane.stall) / (s.plane.max - s.plane.stall))
    const dist = (17 + speedT * 5 + s.boost * 5) * rt.camScale // camScale: dev close-ups
    const cp = Math.cos(c.pitch)
    const fx = -Math.sin(c.yaw) * cp, fy = Math.sin(c.pitch), fz = -Math.cos(c.yaw) * cp
    let x = p.x - fx * dist, y = p.y - fy * dist + 5, z = p.z - fz * dist
    const ground = rt.world.heightAt(x, z) + 4
    if (y < ground) y = ground
    camera.position.set(x, y, z)
    camera.up.set(0, 1, 0)
    camera.lookAt(p.x + fx * 28, p.y + fy * 28 + 1.5, p.z + fz * 28)
    camera.rotateZ(-c.roll)
    const fov = 60 + speedT * 14 + s.boost * 12
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * a
      camera.updateProjectionMatrix()
    }
  }, 1)
  return null
}

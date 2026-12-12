import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Sky } from '@react-three/drei'
import { EffectComposer, Bloom, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { rt } from '../game/runtime.js'
import { useStore } from '../game/store.js'
import { TRACKS } from '../game/tracks.js'
import Terrain from './Terrain.jsx'
import Scatter from './Scatter.jsx'
import Motes from './Motes.jsx'
import Water from './Water.jsx'
import Rings from './Rings.jsx'
import PlaneActor from './PlaneActor.jsx'
import Explosion from './Explosion.jsx'
import FlightLoop from './FlightLoop.jsx'
import CameraRig from './CameraRig.jsx'

// Sun + hemisphere light; the shadow frustum rides along with the plane.
function Lighting({ sky }) {
  const light = useRef()
  const sun = new THREE.Vector3(...sky.sun).normalize()
  useFrame(() => {
    const p = rt.pose, l = light.current
    if (!rt.sim || !l) return
    l.position.set(p.x + sun.x * 800, p.y + sun.y * 800, p.z + sun.z * 800)
    l.target.position.set(p.x, p.y - 40, p.z)
    l.target.updateMatrixWorld()
  })
  return (
    <>
      <hemisphereLight args={sky.hemi || ['#bcd4f0', '#a0724a', 0.55]} />
      <directionalLight
        ref={light} intensity={sky.sunIntensity ?? 3.9} color={sky.sunColor || '#fff1dc'} castShadow
        shadow-mapSize={[3072, 3072]} shadow-bias={-0.0004} shadow-normalBias={0.6}
        shadow-camera-left={-320} shadow-camera-right={320} shadow-camera-top={320} shadow-camera-bottom={-320}
        shadow-camera-near={10} shadow-camera-far={1900}
      />
    </>
  )
}

function World() {
  const sky = TRACKS[rt.trackId].sky
  return (
    <>
      <color attach="background" args={[sky.fog]} />
      <fogExp2 attach="fog" args={[sky.fog, sky.fogDensity]} />
      <Sky distance={9000} sunPosition={sky.sun.map((v) => v * 1000)} turbidity={sky.turbidity} rayleigh={sky.rayleigh} mieCoefficient={0.005} mieDirectionalG={0.85} />
      <Lighting sky={sky} />
      <Terrain />
      <Scatter />
      {rt.world.riverAt && <Water />}
      <Motes color={TRACKS[rt.trackId].sky.mote} />
      <Rings />
      <PlaneActor />
      <Explosion />
      <FlightLoop />
      <CameraRig />
      <EffectComposer multisampling={4}>
        <Bloom intensity={0.4} luminanceThreshold={1} luminanceSmoothing={0.2} mipmapBlur />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.35} darkness={0.45} />
      </EffectComposer>
    </>
  )
}

export default function Scene() {
  const version = useStore((s) => s.worldVersion)
  return (
    <Canvas
      shadows dpr={[1, 2]} gl={{ antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: 60, near: 1, far: 14000, position: [0, 250, 40] }}
    >
      {version > 0 && <World key={version} />}
    </Canvas>
  )
}

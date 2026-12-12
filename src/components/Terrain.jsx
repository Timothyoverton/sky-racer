import { useMemo } from 'react'
import { rt } from '../game/runtime.js'
import { createTerrainMaterial } from '../game/terrainMaterial.js'

export default function Terrain() {
  const material = useMemo(() => createTerrainMaterial(), [])
  return (
    <group>
      {rt.tiles.map((t, i) => (
        <mesh key={i} geometry={t.geometry} material={material} castShadow={t.near} receiveShadow />
      ))}
    </group>
  )
}

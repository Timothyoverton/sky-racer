import { useEffect } from 'react'
import Scene from './components/Scene.jsx'
import Hud from './components/Hud.jsx'
import { Menu, Loading, Pause, Result } from './components/Menu.jsx'
import { bindKeys } from './game/input.js'
import { loadTrack } from './game/runtime.js'
import { getState } from './game/store.js'

export default function App() {
  useEffect(() => {
    loadTrack(getState().track)
    return bindKeys()
  }, [])
  return (
    <>
      <Scene />
      <Hud />
      <Menu />
      <Pause />
      <Result />
      <Loading />
    </>
  )
}

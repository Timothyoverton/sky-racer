import { useStore, setState } from '../game/store.js'
import { TRACKS, TRACK_IDS, COMING_SOON } from '../game/tracks.js'
import { PLANES, PLANE_IDS } from '../game/planes.js'
import { selectPlane, startRun, loadTrack, toMenu } from '../game/runtime.js'
import { fmtTime } from './Hud.jsx'

const Bar = ({ label, n }) => (
  <div className="bar"><span>{label}</span><i>{Array.from({ length: 5 }, (_, k) => <b key={k} className={k < n ? 'on' : ''} />)}</i></div>
)

export function Menu() {
  const phase = useStore((s) => s.phase)
  const plane = useStore((s) => s.plane)
  const track = useStore((s) => s.track)
  const best = useStore((s) => s.best[`${s.track}:${s.plane}`])
  if (phase !== 'menu') return null
  const t = TRACKS[track]
  return (
    <div className="menu">
      <h1>SKY<span>RACER</span></h1>
      <p className="tag">Fly the canyons. Thread the golden loops. Chase the score.</p>

      <h2>Course</h2>
      <div className="tracks">
        {TRACK_IDS.map((id) => (
          <button key={id} className={`track ${id === track ? 'sel' : ''}`} onClick={() => id !== track && loadTrack(id)}>
            <b>{TRACKS[id].name} <em className={`badge ${TRACKS[id].difficulty.toLowerCase()}`}>{TRACKS[id].difficulty}</em></b><small>{TRACKS[id].blurb}</small>
          </button>
        ))}
        {COMING_SOON.map((n) => <div key={n} className="track locked"><b>{n}</b><small>Coming soon</small></div>)}
      </div>

      <h2>Aircraft</h2>
      <div className="planes">
        {PLANE_IDS.map((id) => {
          const p = PLANES[id]
          return (
            <button key={id} className={`plane ${id === plane ? 'sel' : ''}`} onClick={() => selectPlane(id)}>
              <b>{p.name}</b>
              <small>{p.blurb}</small>
              <Bar label="Speed" n={p.stats.speed} /><Bar label="Agility" n={p.stats.agility} /><Bar label="Stability" n={p.stats.stability} />
            </button>
          )
        })}
      </div>

      <div className="row">
        <button className="go-btn" onClick={startRun}>FLY {t.name.toUpperCase()}</button>
        <span className="best">{best ? `Best ${best.toLocaleString()}` : 'No score yet'}</span>
      </div>
      <p className="keys">↑ climb · ↓ dive · ← → bank &nbsp;|&nbsp; Space boost · R restart · Q menu · Esc pause · M mute · Backspace last loop</p>
    </div>
  )
}

export function Loading() {
  const phase = useStore((s) => s.phase)
  const p = useStore((s) => s.progress)
  if (phase !== 'loading') return null
  return (
    <div className="loading">
      <h1>SKY<span>RACER</span></h1>
      <div className="progress"><div style={{ width: `${Math.round(p * 100)}%` }} /></div>
      <small>Building the world…</small>
    </div>
  )
}

export function Pause() {
  const phase = useStore((s) => s.phase)
  if (phase !== 'paused') return null
  return (
    <div className="overlay">
      <h2>Paused</h2>
      <button className="go-btn" onClick={() => setState({ phase: 'flying' })}>Resume</button>
      <button className="ghost" onClick={startRun}>Restart</button>
      <button className="ghost" onClick={toMenu}>Menu</button>
    </div>
  )
}

import { rt } from '../game/runtime.js'
export function Result() {
  const phase = useStore((s) => s.phase)
  if (phase !== 'finished' || !rt.sim?.result) return null
  const r = rt.sim.result
  return (
    <div className="overlay result">
      <h2>{r.record ? 'New best!' : r.outcome === 'crashed' ? 'Round over: 3 crashes' : 'Course complete'}</h2>
      <div className="big">{r.score.toLocaleString()}</div>
      <table>
        <tbody>
          <tr><td>Loops</td><td>{r.hits} / {r.total}</td></tr>
          <tr><td>Best chain</td><td>{r.bestChain}</td></tr>
          <tr><td>Time</td><td>{fmtTime(r.time)}</td></tr>
          {r.outcome === 'complete' && <tr><td>Time bonus</td><td>+{r.timeBonus}</td></tr>}
          <tr><td>Daring flying</td><td>+{r.daring}</td></tr>
          <tr><td>{r.crashes ? `Crashes (${r.crashes})` : 'Clean run'}</td><td>{r.crashes ? '' : `+${r.cleanBonus}`}</td></tr>
        </tbody>
      </table>
      <button className="go-btn" onClick={startRun}>Fly again</button>
      <button className="ghost" onClick={toMenu}>Menu</button>
    </div>
  )
}

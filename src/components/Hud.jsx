// Flight HUD. DOM is updated straight from the sim singleton each animation
// frame (never through React state), like the rest of the per-frame data.
import { useEffect, useRef } from 'react'
import { rt } from '../game/runtime.js'
import { getState, useStore } from '../game/store.js'
import { MAX_CRASHES, MAX_BOOSTS } from '../game/sim.js'

export const fmtTime = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export default function Hud() {
  const root = useRef()
  const phase = useStore((s) => s.phase)
  const count = useStore((s) => s.count)

  useEffect(() => {
    const q = (k) => root.current.querySelector(`[data-k="${k}"]`)
    const el = Object.fromEntries(['speed', 'agl', 'score', 'mult', 'rings', 'time', 'arrow', 'dist', 'dy', 'toasts', 'daring', 'flash', 'chain', 'lives', 'boost', 'boostHint', 'boostFx'].map((k) => [k, q(k)]))
    let seen = 0, raf, lastScore = -1
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const s = rt.sim
      if (!s) return
      const h = rt.world.heightAt(s.x, s.z)
      el.speed.textContent = Math.round(s.v * 3.6)
      el.agl.textContent = Math.max(0, Math.round(s.y - h))
      const sc = Math.round(s.score)
      if (sc !== lastScore) { el.score.textContent = sc.toLocaleString(); lastScore = sc }
      el.rings.textContent = `${Math.min(s.next, rt.world.rings.length)} / ${rt.world.rings.length}`
      el.time.textContent = fmtTime(s.t)
      el.mult.textContent = s.chain > 0 ? `×${(1 + 0.2 * Math.min(s.chain, 10)).toFixed(1)}` : ''
      el.chain.textContent = s.chain > 1 ? `${s.chain} chain` : ''
      el.daring.classList.toggle('on', s.daring && s.status === 'flying')
      const n = rt.world.rings[s.next]
      if (n) {
        const dx = n.x - s.x, dz = n.z - s.z
        const bearing = wrap(Math.atan2(-dx, -dz) - s.psi)
        el.arrow.style.transform = `rotate(${(-bearing * 180) / Math.PI}deg)`
        el.dist.textContent = `${Math.round(Math.hypot(dx, dz, n.y - s.y))} m`
        const dy = Math.round(n.y - s.y)
        el.dy.textContent = Math.abs(dy) < 6 ? '' : dy > 0 ? `▲ ${dy}` : `▼ ${-dy}`
      }
      el.lives.textContent = '✈'.repeat(Math.max(0, MAX_CRASHES - s.crashes)) + '✖'.repeat(Math.min(MAX_CRASHES, s.crashes))
      el.boost.textContent = '⚡'.repeat(s.boosts) + '·'.repeat(MAX_BOOSTS - s.boosts)
      el.boostHint.classList.toggle('on', s.boosts > 0 && s.boostT <= 0 && s.status === 'flying')
      el.boostFx.classList.toggle('on', s.boostT > 0)
      el.flash.classList.toggle('on', s.status === 'crashed')
      for (const e of s.events) {
        if (e.id <= seen) continue
        seen = e.id
        const d = document.createElement('div')
        d.className = `toast ${e.kind}`
        d.innerHTML = `<b>${e.text}</b>${e.pts ? `<span>${e.pts > 0 ? '+' : '−'}${Math.abs(e.pts).toLocaleString()}</span>` : ''}`
        el.toasts.appendChild(d)
        setTimeout(() => d.remove(), 1600)
        while (el.toasts.children.length > 3) el.toasts.firstChild.remove()
      }
    }
    seen = rt.sim?.seq ?? 0
    loop()
    return () => cancelAnimationFrame(raf)
  }, [])

  const show = phase === 'countdown' || phase === 'flying' || phase === 'paused'
  return (
    <div ref={root} className="hud" style={{ display: show ? 'block' : 'none' }}>
      <div data-k="flash" className="flash" />
      <div data-k="boostFx" className="boostfx" />
      <div className="hud-top">
        <div className="stat"><small>TIME</small><strong data-k="time">0:00.0</strong></div>
        <div className="stat lives"><small>LIVES</small><strong data-k="lives" /></div>
        <div className="guide">
          <div className="arrow" data-k="arrow">▲</div>
          <div className="guide-text"><span data-k="dist" /><span data-k="dy" /></div>
        </div>
        <div className="stat right"><small>SCORE</small><strong data-k="score">0</strong>
          <em data-k="mult" /><em data-k="chain" /></div>
      </div>
      <div className="toasts" data-k="toasts" />
      <div className="boost-hint" data-k="boostHint">SPACE ▸ BOOST</div>
      <div className="daring" data-k="daring">DARING ▸ bonus points</div>
      <div className="hud-bottom">
        <div className="stat"><small>BOOST</small><strong className="pips" data-k="boost" /></div>
        <div className="stat"><small>KM/H</small><strong data-k="speed">0</strong></div>
        <div className="stat"><small>LOOPS</small><strong data-k="rings">0 / 0</strong></div>
        <div className="stat"><small>ALT AGL</small><strong data-k="agl">0</strong></div>
      </div>
      {phase === 'countdown' && <div className="count">{count}</div>}
      {phase === 'flying' && count === 0 && <div className="count go">GO</div>}
      {getState().phase === 'countdown' && <div className="hint">↑ climb · ↓ dive · ←→ bank · Space boost · R restart · Q menu</div>}
    </div>
  )
}

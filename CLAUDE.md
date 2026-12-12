# Sky Racer

Browser flying score-attack. React 19 + Vite, three.js via `@react-three/fiber`. No physics engine,
no multiplayer. Deployed to GitHub Pages (`npm run deploy`).

## Architecture
- `src/game/sim.js` — **all rules**: flight model, collision, loops, scoring, respawn. Pure (no DOM/three),
  so `tools/autopilot.js` (`npm run sim`) and the React loop run identical code. Change physics there first
  and check `npm run sim` before touching the browser.
- `src/game/world.js` — flight-line spline, analytic `heightAt(x,z)` (canyon carved around the line), loops.
  The renderer's terrain tiles (`terrainTiles.js`) sample the same function, so collision == visuals.
- `src/game/planes.js` / `tracks.js` — data only. A new plane or track is one object.
- `src/game/store.js` — the only React state (phase machine + choices). Per-frame data lives in the
  `rt.sim` singleton (`runtime.js`); the HUD updates DOM from it directly, never via React state.
- `src/components/` — R3F scene (Terrain, Rings, PlaneActor, CameraRig, FlightLoop) and DOM UI (Hud, Menu).
- Menu is "attract mode": the sim flies itself with `autopilot.js` behind the menu.

## Conventions
- Axes: yaw 0 faces -Z; plane models point their nose at -Z.
- Verify physics/geometry changes in the browser, not just the headless sim. The Browser pane runs at a
  few fps, so judge feel on a real machine; use `?auto=1` for hands-free checks.

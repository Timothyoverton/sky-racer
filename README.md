# Sky Racer

A flying score-attack game for the browser. Fly through canyons, thread the golden
loops, skim the walls, and chase the high score. Three aircraft, arrow-key
controls, realistic 3D terrain.

## Play Now

✈️ **Play the game:** https://timothyoverton.github.io/sky-racer/

## How to Play

1. Pick a **course** and an **aircraft** on the menu, then hit **FLY**.
2. `↑` climb · `↓` dive · `←`/`→` bank and turn. `W`/`A`/`S`/`D` work too.
   Throttle is automatic.
3. Fly **three loops in a row** to earn a boost charge (up to three stored). Press `Space` to
   spend one for a burst of speed. `R` restarts the course instantly, `Q` quits to the menu, `Esc` or `P` pauses, `M` mutes,
   and `Backspace` drops you back at the last loop you flew through (costs the same
   as a crash).
4. Fly through the glowing **golden loops** in order. The arrow at the top of the
   screen points to the next one.
5. The finish loop ends the run and shows your score. You have three lives: the third crash ends the round. Your best per course and
   aircraft is saved in the browser.

### Scoring

| Source | Points |
| --- | --- |
| Gold loop | 100, plus up to 50 for flying through the centre |
| High (cyan) loop | 200. Set above the flight line, so climb to it |
| Tight (pink) loop | 250. A small loop |
| Needle (green) loop | 400. The smallest loop |
| Chequered finish ring | 200 and ends the run |
| Chain | ×0.2 per consecutive loop, up to ×3. Missing a loop or crashing breaks it. Every third loop in a row earns a boost charge |
| Daring flying | a trickle of points for skimming the ground or hugging a canyon wall |
| Time bonus | faster than the par time for your aircraft |
| Clean run | +500 for finishing with no crashes |
| Crash | −250 and you respawn at the last loop. **Three crashes and the round is over** |

### Aircraft

| | Speed | Agility | Stability | |
| --- | --- | --- | --- | --- |
| **Vintage Biplane** | ★★ | ★★★★★ | ★★★★★ | Slow and nimble. Hugs the walls, forgives mistakes. |
| **Stunt Racer** | ★★★ | ★★★★ | ★★★ | Balanced. Quick to roll, quick to climb. |
| **Jet Fighter** | ★★★★★ | ★★ | ★★ | Brutally fast. Wide turns, so plan your lines. |

### Courses

- **Red Rock Canyon** (beginner) — a wide, forgiving desert canyon with a river winding along
  the floor, about 3.4 km, 17 loops. Learn the controls, then learn the walls.
- **Alpine Valley** (intermediate) — a glacial valley under snow-capped peaks: pine forests,
  wildflower meadows and a turquoise river that swells into lakes. About 4 km, 22 loops, with needle loops.
- Fjord Run, Slot Canyon and Volcano Caldera are coming.

## Develop

```bash
npm install
npm run dev      # http://localhost:5180
npm run sim      # headless autopilot check: every plane flies every course
npm run lint
```

Add `?auto=1` to the URL to let the autopilot fly your run, useful for hands-free checks.

## Deploy

```bash
npm run deploy
```

Builds and pushes `dist/` to the `gh-pages` branch (same flow as `speed-racer`).
The repo must have Pages set to serve from the `gh-pages` branch, and
`vite.config.js` sets `base: '/sky-racer/'` for production builds only.

## Architecture

See [CLAUDE.md](CLAUDE.md). In short: `src/game/sim.js` holds every rule as pure
code shared by the browser and the headless harness; `world.js` builds the canyon
height function that both collision and rendering use; planes and courses are
plain data objects.

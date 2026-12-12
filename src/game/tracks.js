// A track is a flight line (control points, metres, y up), the terrain carved
// around it, the golden loops along it, and the sky. Adding a track is adding an
// object here; the world builder does the rest.
//
// terrain: halfWidth = flat floor half-width, wall = floor-to-rim run, floorDepth =
// floor below the flight line, rim = rim above it, relief/scale = mesa noise,
// strata/terrace = layered cliff ledges, ragged = wall edge wobble (m).
// rings: spacing (m), weave = lateral/vertical wobble of the loops (m), tightEvery
// = every Nth loop is a small high-value one.
// Loop varieties. dy lifts the loop above the flight line (a climb to reach it).
export const RING_KINDS = {
  ring: { r: 18, pts: 100, dy: 0, label: 'LOOP' },
  tight: { r: 10, pts: 250, dy: 0, label: 'TIGHT LOOP' },
  high: { r: 14, pts: 200, dy: 32, label: 'HIGH LOOP' },
  tiny: { r: 7, pts: 400, dy: 0, label: 'NEEDLE' },
  finish: { r: 25, pts: 200, dy: 0, label: 'FINISH' },
}

export const TRACKS = {
  'red-rock': {
    id: 'red-rock',
    name: 'Red Rock Canyon',
    blurb: 'The beginner course: a wide, forgiving desert canyon. Learn the controls, then the walls.',
    difficulty: 'Beginner',
    points: [
      [0, 235, 0], [0, 232, -300], [180, 225, -650], [420, 205, -950], [480, 195, -1350],
      [300, 215, -1700], [-60, 228, -1950], [-480, 222, -2200], [-800, 205, -2600],
    ],
    terrain: {
      halfWidth: 70, wall: 125, floorDepth: 62, rim: 90, relief: 110, scale: 900, farBase: 300,
      strata: 7, terrace: 0.7, ragged: 22, flute: 6, floorNoise: 6,
      river: { amp: 26, width: 11, bed: 3.2 },
      palette: ['#c98f59', '#b4522e', '#8a3f27', '#d8b284', '#a8603a'],
      dust: '#d9b383', talus: '#a06a46', cap: '#e6cd9d', wash: '#7d6e60', wet: '#5a4a3a', green: '#7d8f4a',
    },
    rings: { spacing: 190, weave: [24, 12], phase: 0.5, pattern: ['ring', 'ring', 'high', 'ring', 'ring', 'tight', 'ring', 'high', 'ring', 'ring'] }, // no needle loops: save those for harder courses
    sky: { sun: [0.62, 0.5, 0.42], fog: '#d9bf9c', fogDensity: 0.0003, turbidity: 6, rayleigh: 1.3 },
  },
}
export const TRACK_IDS = Object.keys(TRACKS)

// Planned tracks shown (locked) in the menu.
export const COMING_SOON = ['Alpine Valley', 'Fjord Run', 'Slot Canyon', 'Volcano Caldera']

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
      river: { amp: 26, width: 11, bed: 3.2, color: '#1f4f4c', shallow: '#7d7d58', tint: '#8fa6b0' },
      palette: ['#c98f59', '#b4522e', '#8a3f27', '#d8b284', '#a8603a'],
      dust: '#d9b383', talus: '#a06a46', cap: '#e6cd9d', wash: '#7d6e60', wet: '#5a4a3a', green: '#7d8f4a',
    },
    rings: { spacing: 190, weave: [24, 12], phase: 0.5, pattern: ['ring', 'ring', 'high', 'ring', 'ring', 'tight', 'ring', 'high', 'ring', 'ring'] }, // no needle loops: save those for harder courses
    sky: { sun: [0.62, 0.5, 0.42], fog: '#d9bf9c', fogDensity: 0.0003, turbidity: 6, rayleigh: 1.3 },
  },
}
TRACKS['alpine'] = {
  id: 'alpine',
  name: 'Alpine Valley',
  blurb: 'A glacial valley under snow-capped peaks: pine forests, flower meadows and a turquoise lake. Longer, with needle loops.',
  difficulty: 'Intermediate',
  points: [
    [0, 300, 0], [0, 298, -320], [-150, 290, -640], [-330, 276, -950], [-300, 268, -1280], [-80, 274, -1580],
    [200, 288, -1850], [420, 300, -2180], [380, 290, -2520], [150, 275, -2820], [-150, 268, -3100], [-300, 278, -3420],
  ],
  terrain: {
    halfWidth: 70, wall: 300, floorDepth: 58, rim: 250, relief: 250, scale: 1100, farBase: 600,
    strata: 5, terrace: 0, ragged: 34, flute: 12, floorNoise: 12, floorLift: 8, ridge: 1.5, ridgeBias: 1.0,
    river: { amp: 38, width: 11, bed: 3.4, lakes: [[1250, 300, 62], [2550, 260, 46]], color: '#1f7f93', shallow: '#78c8b8', tint: '#9fd0e6' },
    palette: ['#837b74', '#6c6a69', '#948a7d', '#5d6367', '#7a7068'],
    dust: '#a9a55a', talus: '#8d8782', cap: '#f2f6fb', wash: '#8f8a7e', wet: '#59594f', green: '#4f8a3a',
    alpine: { grassLine: 395, grassSoft: 90, snowLine: 410, snowSoft: 90, noise: 70, snow: '#eaf1f8', tundra: '#8a8a52' },
    props: { cacti: 0, spires: 0, trees: 6500, flowers: 3200, treeLine: 430 },
    scrubColors: ['#3f7a35', '#557f3a', '#6d8a45'],
  },
  rings: { spacing: 175, weave: [30, 14], phase: 0.55, pattern: ['ring', 'ring', 'tight', 'ring', 'high', 'ring', 'tiny', 'ring', 'ring', 'high', 'tight', 'ring'] },
  sky: {
    sun: [0.5, 0.58, 0.38], fog: '#bdd3ea', fogDensity: 0.00034, turbidity: 1.6, rayleigh: 1.7,
    hemi: ['#b5d3f5', '#5f7a4c', 0.75], sunColor: '#fff6e6', sunIntensity: 3.6, mote: '#ffffff',
  },
}
export const TRACK_IDS = Object.keys(TRACKS)

// Planned tracks shown (locked) in the menu.
export const COMING_SOON = ['Fjord Run', 'Slot Canyon', 'Volcano Caldera']

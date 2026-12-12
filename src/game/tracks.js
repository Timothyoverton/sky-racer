// A track is a flight line (control points, metres, y up), the terrain carved
// around it, the golden loops along it, and the sky. Adding a track is adding an
// object here; the world builder does the rest.
//
// terrain: halfWidth = flat floor half-width, wall = floor-to-rim run, floorDepth =
// floor below the flight line, rim = rim above it, relief/scale = mesa noise,
// strata/terrace = layered cliff ledges, ragged = wall edge wobble (m).
// rings: spacing (m), weave = lateral/vertical wobble of the loops (m), tightEvery
// = every Nth loop is a small high-value one.
export const TRACKS = {
  'red-rock': {
    id: 'red-rock',
    name: 'Red Rock Canyon',
    blurb: 'A wide desert canyon. Learn the controls, then learn the walls.',
    difficulty: 1,
    points: [
      [0, 235, 0], [0, 232, -300], [180, 225, -650], [420, 205, -950], [480, 195, -1350],
      [300, 215, -1700], [-60, 228, -1950], [-480, 222, -2200], [-800, 205, -2600],
      [-780, 192, -3050], [-480, 205, -3400], [-100, 218, -3650], [300, 205, -3950], [700, 190, -4350],
    ],
    terrain: {
      halfWidth: 70, wall: 125, floorDepth: 62, rim: 90, relief: 110, scale: 900, farBase: 300,
      strata: 7, terrace: 0.7, ragged: 22,
      palette: ['#c98f59', '#b4522e', '#8a3f27', '#d8b284', '#a8603a'],
      dust: '#d9b383',
    },
    rings: { spacing: 190, weave: [24, 12], phase: 0.5, radius: 18, tightEvery: 5, tightRadius: 10 },
    sky: { sun: [0.55, 0.42, -0.45], fog: '#e8d2b4', fogDensity: 0.00038, turbidity: 7, rayleigh: 1.6 },
  },
}
export const TRACK_IDS = Object.keys(TRACKS)

// Planned tracks shown (locked) in the menu.
export const COMING_SOON = ['Alpine Valley', 'Fjord Run', 'Slot Canyon', 'Volcano Caldera']

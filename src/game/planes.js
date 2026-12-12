// Flight characteristics. Speeds in m/s, angles in radians.
//   cruise/max/stall  – automatic throttle target, speed cap, stall threshold
//   thrustK           – how quickly speed returns to cruise (1/s)
//   gravK             – how much a climb bleeds / a dive adds speed
//   maxBank/rollRate  – bank limit and how fast the plane rolls into it
//   turnK/maxTurn     – coordinated-turn gain and the yaw-rate ceiling (rad/s)
//   pitchRate/level   – pitch authority and self-levelling when hands are off
//   sag               – nose drop while banked (pull up to hold height)
//   span              – wingspan, used for wingtip collision
export const PLANES = {
  biplane: {
    id: 'biplane',
    name: 'Vintage Biplane',
    blurb: 'Slow and nimble. Hugs the walls, forgives mistakes.',
    cruise: 40, max: 56, stall: 22, thrustK: 0.35, gravK: 0.8,
    maxBank: 1.15, rollRate: 3.2, turnK: 2.4, maxTurn: 1.05,
    pitchRate: 1.5, level: 0.7, sag: 0.45, span: 8,
    stats: { speed: 2, agility: 5, stability: 5 },
  },
  stunt: {
    id: 'stunt',
    name: 'Stunt Racer',
    blurb: 'Balanced aerobatic monoplane. Quick to roll, quick to climb.',
    cruise: 62, max: 88, stall: 32, thrustK: 0.3, gravK: 0.8,
    maxBank: 1.3, rollRate: 4.0, turnK: 2.1, maxTurn: 0.8,
    pitchRate: 1.3, level: 0.55, sag: 0.5, span: 7.5,
    stats: { speed: 3, agility: 4, stability: 3 },
  },
  jet: {
    id: 'jet',
    name: 'Jet Fighter',
    blurb: 'Brutally fast. Wide turns and a long, hungry glide path.',
    cruise: 98, max: 135, stall: 48, thrustK: 0.25, gravK: 0.7,
    maxBank: 1.3, rollRate: 2.8, turnK: 1.6, maxTurn: 0.5,
    pitchRate: 0.95, level: 0.4, sag: 0.4, span: 10,
    stats: { speed: 5, agility: 2, stability: 2 },
  },
}
export const PLANE_IDS = Object.keys(PLANES)

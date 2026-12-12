// Small deterministic value-noise toolkit shared by terrain and textures.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const fade = (t) => t * t * (3 - 2 * t)
export const smooth = (a, b, x) => fade(clamp((x - a) / (b - a), 0, 1))

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}

export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z)
  const u = fade(x - xi), v = fade(z - zi)
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

// Fractal sum in 0..1.
export function fbm(x, z, oct = 4) {
  let amp = 0.5, f = 1, sum = 0, norm = 0
  for (let i = 0; i < oct; i++) {
    sum += amp * noise(x * f + i * 17.3, z * f + i * 5.1)
    norm += amp
    amp *= 0.5
    f *= 2.03
  }
  return sum / norm
}

// Sharp-crested ridges in 0..1.
export function ridged(x, z, oct = 3) {
  let amp = 0.5, f = 1, sum = 0, norm = 0
  for (let i = 0; i < oct; i++) {
    sum += amp * (1 - Math.abs(2 * noise(x * f + i * 9.7, z * f + i * 3.3) - 1))
    norm += amp
    amp *= 0.5
    f *= 2.1
  }
  return sum / norm
}

// Tileable noise (period p lattice cells) for repeating textures.
const ph = (x, z, p) => hash(((x % p) + p) % p, ((z % p) + p) % p)
export function tileNoise(x, z, p) {
  const xi = Math.floor(x), zi = Math.floor(z)
  const u = fade(x - xi), v = fade(z - zi)
  return lerp(lerp(ph(xi, zi, p), ph(xi + 1, zi, p), u), lerp(ph(xi, zi + 1, p), ph(xi + 1, zi + 1, p), u), v)
}

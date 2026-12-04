// world.js — the Veil sector: every place worth reaching, fixed in one place so the
// map, the minimap, the scan system and the renderer all agree on it.
export const WORLD_W = 5200
export const WORLD_H = 3800

// Deterministic random: the same seed draws the same stars, rocks and nebulae every run.
export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const BODIES = [
  { id: 'meridian', name: 'Meridian Gate', kind: 'station', x: 600, y: 1900, r: 46, color: '#8fd8ff', glow: '#3fa9e0', blurb: 'Home station. Dock here to refuel and finish the survey.' },
  { id: 'cinder', name: 'Cinder', kind: 'planet', x: 1500, y: 700, r: 92, color: '#ff7a3c', glow: '#ff4d00', blurb: 'A volcanic world, cracked open and still glowing.' },
  { id: 'thale', name: 'Thale', kind: 'moon', x: 2350, y: 520, r: 54, color: '#4fc3f7', glow: '#1b7fb8', blurb: 'An ocean moon. Its tides run backwards twice a day.' },
  { id: 'rustfall', name: 'Rustfall', kind: 'planet', x: 3350, y: 820, r: 112, color: '#d97b4f', glow: '#a34d28', blurb: 'A desert planet littered with the bones of an older fleet.' },
  { id: 'choir', name: 'The Choir', kind: 'gas', x: 4450, y: 950, r: 150, color: '#e8c97a', glow: '#c9a24d', blurb: 'A ringed gas giant that hums. Skim its clouds to scoop fuel.' },
  { id: 'vigil', name: 'Pale Vigil', kind: 'ice', x: 4650, y: 2150, r: 82, color: '#cfe8ff', glow: '#7fb2e0', blurb: 'An ice world that never turns its dark side away.' },
  { id: 'ember', name: 'Ember Drift', kind: 'field', x: 3850, y: 1850, r: 170, color: '#9a8f7a', glow: '#6b5f4d', blurb: 'A slow asteroid field. Something old is buried in the rocks.' },
  { id: 'hollow', name: 'Hollow Star', kind: 'derelict', x: 2900, y: 2450, r: 58, color: '#b8a6c9', glow: '#7a5f9e', blurb: 'A dead station, dark for forty years. Its vault is still sealed.' },
  { id: 'verdant', name: 'Verdant', kind: 'planet', x: 1800, y: 2950, r: 104, color: '#5ec96a', glow: '#2e8b3a', blurb: 'A jungle planet. The canopy hides a landing grid.' },
  { id: 'maw', name: 'The Maw', kind: 'hole', x: 950, y: 3250, r: 62, color: '#1a0b2e', glow: '#8b5cf6', blurb: 'A small black hole, patiently eating light since before we arrived.' },
  { id: 'glasssea', name: 'Glasssea', kind: 'moon', x: 3650, y: 3150, r: 62, color: '#9be8d8', glow: '#3fae96', blurb: 'A crystal moon. Its plains ring like struck glass.' },
  { id: 'silence', name: 'The Long Silence', kind: 'probe', x: 4800, y: 3250, r: 40, color: '#e8e8e8', glow: '#9aa0b0', blurb: 'A probe that stopped answering in 2089. It is still broadcasting.' },
]

export function bodyById(id) {
  return BODIES.find((b) => b.id === id)
}

// The 8 anomalies the survey must scan. Scanning one logs a discovery and, for three
// of them, reveals where a relic is buried — the discovery changes the next move.
export const ANOMALIES = [
  { id: 'an-cinder', bodyId: 'cinder', title: 'Cinder eruption vents', points: 150, text: 'Vents on Cinder pulse every 11 seconds, venting gas rich in helium-3. Mira Solen logs the rhythm: a refinery could live here.', reveals: null },
  { id: 'an-thale', bodyId: 'thale', title: 'Thale backward tides', points: 150, text: 'Thale\u2019s ocean rises against its moon\u2019s pull. The tide table Mira Solen charts predicts a dry causeway at 09:14 — a landing window.', reveals: null },
  { id: 'an-rustfall', bodyId: 'rustfall', title: 'Rustfall fleet ruins', points: 150, text: 'Among the wrecked hulls on Rustfall, one beacon still blinks. Its log names a cargo jettisoned into the Ember Drift: the Sunken Bell.', reveals: 'relic-bell' },
  { id: 'an-choir', bodyId: 'choir', title: 'The Choir storm song', points: 150, text: 'The Choir\u2019s storm bands sing at 432 Hz. Inside the song, a fuel cache drifts — an old tanker, intact, tanks full.', reveals: 'cache-choir' },
  { id: 'an-vigil', bodyId: 'vigil', title: 'Pale Vigil geysers', points: 150, text: 'Geysers on Pale Vigil throw frozen spray 3 km high. The spray carries organic compounds — the first hint of life in the Veil.', reveals: null },
  { id: 'an-hollow', bodyId: 'hollow', title: 'Hollow Star vault', points: 150, text: 'The derelict\u2019s vault door is warm. Inside, the captain\u2019s log of the Hollow Star — and the crew manifest Mira Solen was sent to find.', reveals: 'relic-log' },
  { id: 'an-maw', bodyId: 'maw', title: 'The Maw event horizon', points: 150, text: 'At the edge of the Maw, time stretches 4 seconds per orbit. A probe dropped in 2089 returns its own signal, 137 years late.', reveals: null },
  { id: 'an-silence', bodyId: 'silence', title: 'The Long Silence signal', points: 150, text: 'The probe answers at last: 41 words, in Mira Solen\u2019s own voice, recorded before she was born. The core holds the rest.', reveals: 'relic-core' },
]

// The 3 relics. Each is hidden until its anomaly is scanned, then it shows on the map.
export const RELICS = [
  { id: 'relic-bell', name: 'The Sunken Bell', x: 3790, y: 1790, points: 300, revealedBy: 'an-rustfall', text: 'A ship\u2019s bell, cast in 2041, still ringing faintly in the vacuum of the Drift.' },
  { id: 'relic-log', name: 'Captain\u2019s Log', x: 2900, y: 2450, points: 300, revealedBy: 'an-hollow', text: 'The Hollow Star\u2019s last log, sealed in its vault: 212 names, and one apology.' },
  { id: 'relic-core', name: 'First Signal Core', x: 4800, y: 3250, points: 300, revealedBy: 'an-silence', text: 'The probe\u2019s memory core — 41 words from a voice that should not exist yet.' },
]

// Floating fuel canisters, free for the taking. 4 of them, +40 fuel each.
export const CANISTERS = [
  { id: 'can-1', x: 1150, y: 1250 },
  { id: 'can-2', x: 2750, y: 1300 },
  { id: 'can-3', x: 4150, y: 2650 },
  { id: 'can-4', x: 1500, y: 2450 },
]

// Asteroids: a dense field around Ember Drift, a sparse scattering elsewhere.
export function buildAsteroids() {
  const rng = mulberry32(20261204)
  const rocks = []
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2
    const d = 40 + rng() * 175
    rocks.push({
      x: 3850 + Math.cos(a) * d,
      y: 1850 + Math.sin(a) * d,
      r: 9 + rng() * 17,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.4,
      verts: 7 + Math.floor(rng() * 4),
      seed: rng(),
    })
  }
  for (let i = 0; i < 14; i++) {
    rocks.push({
      x: 300 + rng() * 4600,
      y: 300 + rng() * 3200,
      r: 7 + rng() * 12,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.3,
      verts: 7 + Math.floor(rng() * 4),
      seed: rng(),
    })
  }
  return rocks
}

// Background: three parallax star layers and a few soft nebulae, seeded once.
export function buildSky() {
  const rng = mulberry32(77)
  const stars = []
  for (let layer = 0; layer < 3; layer++) {
    const count = [260, 170, 90][layer]
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        layer,
        size: 0.6 + rng() * (layer === 2 ? 1.8 : 1.1),
        tw: rng() * Math.PI * 2,
        tint: ['#ffffff', '#cfe4ff', '#ffe9c4'][Math.floor(rng() * 3)],
      })
    }
  }
  const nebulae = []
  const palette = ['#3b2a6b', '#123a5c', '#5c2333', '#1d4a3a', '#4a3a12']
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: rng() * WORLD_W,
      y: rng() * WORLD_H,
      r: 320 + rng() * 420,
      color: palette[i % palette.length],
    })
  }
  return { stars, nebulae }
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  return Math.sqrt(dx * dx + dy * dy)
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v
}

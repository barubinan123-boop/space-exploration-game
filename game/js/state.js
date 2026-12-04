// state.js — one game state object, and every change to it (log, score, objectives).
// The renderer and the HUD only read this; they never mutate it themselves.
import { ANOMALIES, BODIES, CANISTERS, RELICS, bodyById } from './world.js'

export const FUEL_MAX = 240
export const HULL_MAX = 100
export const MISSION_SECONDS = 720 // 12:00 on the clock
export const SCAN_RANGE = 340
export const SCAN_SECONDS = 2.2

export function createState() {
  return {
    phase: 'title', // title | playing | complete | failed | timeup
    time: 0, // seconds since launch
    clock: MISSION_SECONDS,
    score: 0,
    fuel: FUEL_MAX,
    hull: HULL_MAX,
    ship: { x: 700, y: 1900, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    camera: { x: 700, y: 1900, zoom: 1 },
    scanned: {}, // anomaly id -> true
    relics: {}, // relic id -> true
    visited: {}, // body id -> true
    canisters: {}, // canister id -> true (taken)
    cacheFound: false, // Choir fuel cache revealed
    log: [], // { t, text, kind } newest first, capped
    scan: { target: null, progress: 0, active: false }, // current scan
    toast: null, // { text, until } big centre message
    nav: null, // { x, y, label } player-set nav marker
    flare: null, // { until, text } solar flare warning
    nextFlare: 95,
    shake: 0,
    particles: [],
    trail: [], // ship positions for the route trail
    endReason: '',
    docked: false,
    scoop: false,
    stats: { thrustSeconds: 0, distance: 0, scans: 0 },
  }
}

export function addLog(state, text, kind = 'info') {
  state.log.unshift({ t: state.time, text, kind })
  if (state.log.length > 40) state.log.length = 40
}

export function showToast(state, text, seconds = 4) {
  state.toast = { text, until: state.time + seconds }
}

export function addScore(state, points, why) {
  state.score += points
  addLog(state, `+${points} pts — ${why}`, 'score')
}

export function markVisited(state, body) {
  if (state.visited[body.id]) return
  state.visited[body.id] = true
  addScore(state, 25, `first approach: ${body.name}`)
}

export function completeAnomaly(state, anomaly) {
  if (state.scanned[anomaly.id]) return
  state.scanned[anomaly.id] = true
  state.stats.scans++
  addScore(state, anomaly.points, `surveyed: ${anomaly.title}`)
  addLog(state, anomaly.text, 'discovery')
  showToast(state, `DISCOVERY — ${anomaly.title}`, 5)
  if (anomaly.reveals === 'cache-choir') {
    state.cacheFound = true
    addLog(state, 'Fuel cache marked on the map — an old tanker near The Choir.', 'clue')
  }
  if (anomaly.reveals && anomaly.reveals.startsWith('relic-')) {
    const relic = RELICS.find((r) => r.id === anomaly.reveals)
    if (relic) addLog(state, `Relic located: ${relic.name}. Fly within 70 m to recover it.`, 'clue')
  }
}

export function collectRelic(state, relic) {
  if (state.relics[relic.id]) return
  state.relics[relic.id] = true
  addScore(state, relic.points, `relic recovered: ${relic.name}`)
  addLog(state, relic.text, 'relic')
  showToast(state, `RELIC RECOVERED — ${relic.name}`, 5)
}

export function takeCanister(state, can) {
  if (state.canisters[can.id]) return
  state.canisters[can.id] = true
  state.fuel = Math.min(FUEL_MAX, state.fuel + 40)
  addLog(state, `Fuel canister recovered (+40). Tank at ${Math.round(state.fuel)}.`, 'fuel')
}

export function scannedCount(state) {
  return ANOMALIES.filter((a) => state.scanned[a.id]).length
}

export function relicCount(state) {
  return RELICS.filter((r) => state.relics[r.id]).length
}

export function objectivesDone(state) {
  return scannedCount(state) === ANOMALIES.length && relicCount(state) === RELICS.length
}

// The nearest body the player can scan right now, or null.
export function scannableNear(state) {
  const s = state.ship
  let best = null
  let bestD = Infinity
  for (const a of ANOMALIES) {
    if (state.scanned[a.id]) continue
    const b = bodyById(a.bodyId)
    const d = Math.hypot(b.x - s.x, b.y - s.y) - b.r
    if (d < SCAN_RANGE && d < bestD) {
      bestD = d
      best = { anomaly: a, body: b, edge: d }
    }
  }
  return best
}

export function nearestBody(state) {
  const s = state.ship
  let best = null
  let bestD = Infinity
  for (const b of BODIES) {
    const d = Math.hypot(b.x - s.x, b.y - s.y)
    if (d < bestD) {
      bestD = d
      best = { body: b, d }
    }
  }
  return best
}

export function missionTimeLeft(state) {
  return Math.max(0, state.clock)
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export function formatLogTime(t) {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function canisterList() {
  return CANISTERS
}

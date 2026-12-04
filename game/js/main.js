// main.js — the entry point: boots the canvas, runs the loop, wires the title and
// end screens, and stages screenshot states (?shot=cover|scan|map|dock) so the
// cover shows real running gameplay, never a title modal.
import { ANOMALIES, BODIES, RELICS, buildAsteroids } from './world.js'
import { addLog, createState, relicCount, scannedCount } from './state.js'
import { updateShip, updateParticles } from './ship.js'
import { updateScan } from './scan.js'
import { render, resizeCanvas, tickClock } from './render.js'
import { buildHud, updateHud } from './hud.js'
import { drawMinimap, minimapToWorld } from './minimap.js'
import { bindInput, createInput } from './input.js'
import { ensureAudio, isMuted, playAlarm, playClick, playDiscovery, playDock, playRelic, playScanPing, startThrust, stopThrust, toggleMute } from './audio.js'

const canvas = document.getElementById('game-canvas')
const ctx = canvas.getContext('2d')
const hud = buildHud(document)
const minimapCanvas = document.getElementById('hud-minimap')
const input = createInput()
const asteroids = buildAsteroids()

let dpr = resizeCanvas(canvas)
window.addEventListener('resize', () => {
  dpr = resizeCanvas(canvas)
})

let state = createState()
let paused = false
let lastScanned = 0
let lastRelics = 0
let lowFuelWarned = false

const titleScreen = document.getElementById('screen-title')
const endScreen = document.getElementById('screen-end')
const endTitle = document.getElementById('end-title')
const endText = document.getElementById('end-text')
const endStats = document.getElementById('end-stats')

function startGame() {
  ensureAudio()
  playClick()
  state = createState()
  state.phase = 'playing'
  paused = false
  lastScanned = 0
  lastRelics = 0
  lowFuelWarned = false
  addLog(state, 'Kestrel away from Meridian Gate. Captain Mira Solen on the survey: 8 anomalies, 3 relics, 12 minutes.', 'info')
  addLog(state, 'Fuel 240. Thrust burns it — dock at the Gate, scoop at The Choir, or grab a canister.', 'fuel')
  titleScreen.classList.add('hidden')
  endScreen.classList.add('hidden')
}

function restartGame() {
  startGame()
}

function showEnd() {
  const done = state.phase === 'complete'
  endTitle.textContent = state.phase === 'complete' ? 'SURVEY COMPLETE' : state.phase === 'timeup' ? 'TIME EXPIRED' : 'MISSION FAILED'
  endTitle.classList.toggle('good', done)
  endText.textContent = state.endReason
  const mins = Math.floor(state.time / 60)
  const secs = Math.floor(state.time % 60)
  endStats.innerHTML = [
    `FINAL SCORE — <b>${state.score}</b>`,
    `Anomalies surveyed — <b>${scannedCount(state)} / 8</b>`,
    `Relics recovered — <b>${relicCount(state)} / 3</b>`,
    `Distance flown — <b>${Math.round(state.stats.distance / 100) / 10} km</b>`,
    `Time on mission — <b>${mins}:${String(secs).padStart(2, '0')}</b>`,
  ].join('<br>')
  endScreen.classList.remove('hidden')
}

bindInput(input, {
  onMute: () => {
    const m = toggleMute()
    addLog(state, m ? 'Sound muted.' : 'Sound on.', 'info')
  },
  onPause: () => {
    if (state.phase === 'playing') paused = !paused
  },
  onRestart: () => {
    if (state.phase !== 'title') restartGame()
  },
  onConfirm: () => {
    if (state.phase === 'title') startGame()
    else if (state.phase === 'complete' || state.phase === 'failed' || state.phase === 'timeup') restartGame()
  },
  onEscape: () => {
    if (state.phase === 'playing') paused = !paused
  },
})

document.getElementById('btn-launch').addEventListener('click', startGame)
document.getElementById('btn-restart').addEventListener('click', restartGame)
document.getElementById('btn-mute').addEventListener('click', () => {
  const m = toggleMute()
  document.getElementById('btn-mute').textContent = m ? 'SOUND: OFF' : 'SOUND: ON'
})
document.getElementById('btn-scan').addEventListener('mousedown', () => {
  input.scan = true
})
window.addEventListener('mouseup', () => {
  if (document.activeElement === document.getElementById('btn-scan')) input.scan = false
})
document.getElementById('btn-scan').addEventListener('mouseup', () => {
  input.scan = false
})
minimapCanvas.addEventListener('click', (e) => {
  const w = minimapToWorld(minimapCanvas, e.clientX, e.clientY)
  let label = 'waypoint'
  let bestD = Infinity
  for (const b of BODIES) {
    const d = Math.hypot(b.x - w.x, b.y - w.y)
    if (d < bestD) {
      bestD = d
      label = b.name
    }
  }
  state.nav = { x: w.x, y: w.y, label: bestD < 260 ? label : 'waypoint' }
  playClick()
})

// --- Screenshot staging ----------------------------------------------------
// ?shot=cover|scan|map|dock drops the game into a rich mid-flight state so the
// screenshots are real renders of running gameplay, not the title screen.
function stageShot(mode) {
  state = createState()
  state.phase = 'playing'
  titleScreen.classList.add('hidden')
  const s = state.ship
  if (mode === 'cover') {
    s.x = 4140
    s.y = 1260
    s.angle = -Math.PI / 4
    s.vx = 190
    s.vy = -150
    s.thrusting = true
    state.fuel = 163
    state.clock = 521
    state.time = 199
    state.score = 475
    state.hull = 88
    state.scanned = { 'an-cinder': true, 'an-thale': true, 'an-rustfall': true }
    state.relics = { 'relic-bell': true }
    state.visited = { cinder: true, thale: true, rustfall: true, choir: true, meridian: true }
    state.scan = { target: 'an-choir', progress: 0.62, active: true }
    state.nav = { x: 4450, y: 950, label: 'The Choir' }
    // Log oldest first: addLog puts each new line on top, newest first.
    state.time = 12
    addLog(state, 'Kestrel away from Meridian Gate. 8 anomalies, 3 relics, 12 minutes.', 'info')
    state.time = 64
    addLog(state, 'Cinder eruption vents surveyed. The vents pulse every 11 seconds, rich in helium-3.', 'discovery')
    state.time = 118
    addLog(state, 'Thale backward tides surveyed. A dry causeway opens at 09:14 — a landing window.', 'discovery')
    state.time = 164
    addLog(state, 'Rustfall fleet ruins surveyed. A beacon names a cargo in the Ember Drift: the Sunken Bell.', 'discovery')
    state.time = 199
    addLog(state, 'Relic recovered: The Sunken Bell — a ship\u2019s bell, cast in 2041, still ringing faintly.', 'relic')
    state.trail = trailFrom(700, 1900, 4140, 1260)
  } else if (mode === 'scan') {
    s.x = 3180
    s.y = 690
    s.angle = 0.5
    s.vx = 40
    s.vy = 20
    state.fuel = 201
    state.clock = 640
    state.time = 80
    state.score = 175
    state.scanned = { 'an-cinder': true }
    state.visited = { cinder: true, rustfall: true, meridian: true }
    state.scan = { target: 'an-rustfall', progress: 0.78, active: true }
    state.nav = { x: 3350, y: 820, label: 'Rustfall' }
    state.time = 12
    addLog(state, 'Kestrel away from Meridian Gate. 8 anomalies, 3 relics, 12 minutes.', 'info')
    state.time = 80
    addLog(state, 'Cinder eruption vents surveyed. The vents pulse every 11 seconds, rich in helium-3.', 'discovery')
    state.trail = trailFrom(700, 1900, 3180, 690)
  } else if (mode === 'map') {
    s.x = 3100
    s.y = 2100
    s.angle = 0.9
    s.vx = 120
    s.vy = 60
    state.camera.zoom = 0.55
    state.fuel = 120
    state.clock = 380
    state.time = 340
    state.score = 900
    state.scanned = { 'an-cinder': true, 'an-thale': true, 'an-rustfall': true, 'an-choir': true, 'an-vigil': true }
    state.relics = { 'relic-bell': true, 'relic-log': true }
    state.visited = { cinder: true, thale: true, rustfall: true, choir: true, vigil: true, ember: true, hollow: true, meridian: true }
    state.nav = { x: 4800, y: 3250, label: 'The Long Silence' }
    state.time = 12
    addLog(state, 'Kestrel away from Meridian Gate. 8 anomalies, 3 relics, 12 minutes.', 'info')
    state.time = 150
    addLog(state, 'Relic recovered: The Sunken Bell.', 'relic')
    state.time = 210
    addLog(state, 'The Choir storm song surveyed. A fuel cache drifts inside the song — an old tanker.', 'discovery')
    state.time = 290
    addLog(state, 'Pale Vigil geysers surveyed. The spray carries organic compounds — the first hint of life.', 'discovery')
    state.time = 340
    addLog(state, 'Relic recovered: Captain\u2019s Log — the Hollow Star\u2019s last log, 212 names, one apology.', 'relic')
    state.trail = trailFrom(700, 1900, 3100, 2100)
  } else if (mode === 'dock') {
    s.x = 660
    s.y = 1900
    s.angle = Math.PI
    s.vx = 0
    s.vy = 0
    state.fuel = 41
    state.clock = 150
    state.time = 570
    state.score = 1450
    state.scanned = { 'an-cinder': true, 'an-thale': true, 'an-rustfall': true, 'an-choir': true, 'an-vigil': true, 'an-hollow': true, 'an-maw': true }
    state.relics = { 'relic-bell': true, 'relic-log': true, 'relic-core': true }
    state.visited = { cinder: true, thale: true, rustfall: true, choir: true, vigil: true, hollow: true, maw: true, ember: true, silence: true, meridian: true }
    state.docked = true
    state.time = 470
    addLog(state, 'The Maw event horizon surveyed. A probe returns its own signal, 137 years late.', 'discovery')
    state.time = 540
    addLog(state, 'Relic recovered: First Signal Core — 41 words from a voice that should not exist yet.', 'relic')
    state.time = 570
    addLog(state, 'Docked at Meridian Gate — refuelling. One anomaly left: the Long Silence signal.', 'fuel')
    state.trail = trailFrom(4800, 3250, 660, 1900)
  }
  state.camera.x = s.x
  state.camera.y = s.y
  // The map shot frames the busy Ember Drift / Hollow Star cluster, not just the ship.
  if (mode === 'map') {
    state.camera.x = 3500
    state.camera.y = 2300
  }
}

function trailFrom(x0, y0, x1, y1) {
  const pts = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    pts.push({
      x: x0 + (x1 - x0) * t + Math.sin(t * 9) * 60,
      y: y0 + (y1 - y0) * t + Math.cos(t * 7) * 60,
    })
  }
  return pts
}

// --- Main loop -------------------------------------------------------------
let last = performance.now()
let trailTimer = 0
let ended = false

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  tickClock(dt)

  if (!frozen && state.phase === 'playing' && !paused) {
    state.time += dt
    state.clock = Math.max(0, state.clock - dt)

    // Solar flare every ~95 s: 12 s of warning, scans run at half speed.
    if (!state.flare && state.time > state.nextFlare) {
      state.flare = { until: state.time + 12, text: 'SOLAR FLARE' }
      state.nextFlare = state.time + 95 + Math.random() * 40
      addLog(state, 'Solar flare warning — scans run slow while the storm passes.', 'warn')
      playAlarm()
    }
    if (state.flare && state.time > state.flare.until) state.flare = null

    const effectiveInput = state.flare ? { ...input, scan: input.scan } : input
    // During a flare the scanner answers slowly: halve scan progress by
    // consuming the input only every other frame.
    if (state.flare && Math.floor(now / 32) % 2 === 0) effectiveInput.scan = false

    updateShip(state, effectiveInput, dt)
    updateScan(state, effectiveInput, dt, asteroids)
    updateParticles(state, dt)

    // Route trail.
    trailTimer += dt
    if (trailTimer > 0.25) {
      trailTimer = 0
      state.trail.push({ x: state.ship.x, y: state.ship.y })
      if (state.trail.length > 420) state.trail.shift()
    }

    // Camera follows the ship.
    const cam = state.camera
    const k = 1 - Math.pow(0.001, dt)
    cam.x += (state.ship.x - cam.x) * k
    cam.y += (state.ship.y - cam.y) * k

    // Sound cues on transitions.
    const sc = scannedCount(state)
    if (sc > lastScanned) {
      playDiscovery()
      lastScanned = sc
    }
    const rc = relicCount(state)
    if (rc > lastRelics) {
      playRelic()
      lastRelics = rc
    }
    if (state.fuel < 40 && !lowFuelWarned) {
      lowFuelWarned = true
      playAlarm()
      addLog(state, 'LOW FUEL — dock at Meridian Gate, scoop at The Choir, or grab a canister.', 'warn')
    }
    if (state.fuel > 60) lowFuelWarned = false
    if (state.docked && !state.wasDocked) playDock()
    state.wasDocked = state.docked
    if (state.ship.thrusting) startThrust()
    else stopThrust()

    if (state.clock <= 0 && state.phase === 'playing') {
      state.phase = 'timeup'
      state.endReason = `The 12-minute window closed with ${scannedCount(state)}/8 anomalies and ${relicCount(state)}/3 relics. The Veil keeps the rest for next time.`
    }
  } else {
    stopThrust()
  }

  if ((state.phase === 'complete' || state.phase === 'failed' || state.phase === 'timeup') && !ended) {
    ended = true
    stopThrust()
    showEnd()
  }
  if (state.phase === 'playing') ended = false

  render(ctx, state, canvas, dpr, asteroids)
  updateHud(hud, state)
  drawMinimap(minimapCanvas, state)
}

const params = new URLSearchParams(location.search)
const shot = params.get('shot')
// In screenshot mode the state is staged and frozen: the frame is a real render
// of the game's own code, held still so the photo catches it mid-flight.
const frozen = params.has('shot')
if (shot) {
  stageShot(shot)
  document.getElementById('hud-scan').classList.add('show')
}

updateHud(hud, state)
requestAnimationFrame(frame)

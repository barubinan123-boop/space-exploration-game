// ship.js — the Kestrel's flight model: thrust with real drift, gravity wells that
// bend a route, braking, and the fuel that makes every burn a decision.
import { BODIES, WORLD_H, WORLD_W, clamp, dist } from './world.js'
import { FUEL_MAX } from './state.js'

const THRUST = 250 // px/s^2
const TURN = 3.4 // rad/s
const MAX_SPEED = 430
const DRAG = 0.1 // gentle space drag, keeps drift readable but not endless
const BURN = 2.4 // fuel per second at full thrust
const BRAKE_BURN = 0.8
const BRAKE = 320

export function updateShip(state, input, dt) {
  const s = state.ship
  if (state.phase !== 'playing') return

  // Steering: A/D or arrows rotate; W/up thrusts; S/down brakes.
  if (input.left) s.angle -= TURN * dt
  if (input.right) s.angle += TURN * dt

  s.thrusting = false
  if (input.thrust && state.fuel > 0) {
    const ax = Math.cos(s.angle) * THRUST
    const ay = Math.sin(s.angle) * THRUST
    s.vx += ax * dt
    s.vy += ay * dt
    state.fuel = Math.max(0, state.fuel - BURN * dt)
    state.stats.thrustSeconds += dt
    s.thrusting = true
    spawnExhaust(state, dt)
  }
  if (input.brake && state.fuel > 0) {
    const speed = Math.hypot(s.vx, s.vy)
    if (speed > 5) {
      const k = Math.min(1, (BRAKE * dt) / speed)
      s.vx -= s.vx * k
      s.vy -= s.vy * k
      state.fuel = Math.max(0, state.fuel - BRAKE_BURN * dt)
    }
  }

  // Gravity: big bodies pull the ship inside 3.5 radii. Close passes bend a route
  // for free — and the Maw pulls hard enough to be a real threat.
  for (const b of BODIES) {
    if (b.kind === 'station' || b.kind === 'field') continue
    const d = dist(s.x, s.y, b.x, b.y)
    const reach = b.r * 3.5
    if (d < reach && d > b.r * 0.6) {
      const pull = b.kind === 'hole' ? 52000 : 9000
      const a = Math.min(140, pull / (d * d * 0.12 + 40))
      s.vx += ((b.x - s.x) / d) * a * dt
      s.vy += ((b.y - s.y) / d) * a * dt
    }
    if (b.kind === 'hole' && d < b.r + 28) {
      state.hull = Math.max(0, state.hull - 26 * dt)
      state.shake = Math.max(state.shake, 6)
    }
  }

  // Drag and speed cap.
  const dragK = Math.max(0, 1 - DRAG * dt)
  s.vx *= dragK
  s.vy *= dragK
  const speed = Math.hypot(s.vx, s.vy)
  if (speed > MAX_SPEED) {
    s.vx = (s.vx / speed) * MAX_SPEED
    s.vy = (s.vy / speed) * MAX_SPEED
  }

  s.x += s.vx * dt
  s.y += s.vy * dt
  state.stats.distance += speed * dt

  // Soft world edge: the sector ends, the ship bounces gently back in.
  if (s.x < 40) { s.x = 40; s.vx = Math.abs(s.vx) * 0.5 }
  if (s.x > WORLD_W - 40) { s.x = WORLD_W - 40; s.vx = -Math.abs(s.vx) * 0.5 }
  if (s.y < 40) { s.y = 40; s.vy = Math.abs(s.vy) * 0.5 }
  if (s.y > WORLD_H - 40) { s.y = WORLD_H - 40; s.vy = -Math.abs(s.vy) * 0.5 }

  // Docking at Meridian Gate: slow and close refuels the tank.
  const gate = BODIES[0]
  const gd = dist(s.x, s.y, gate.x, gate.y)
  state.docked = gd < gate.r + 46 && speed < 70
  if (state.docked) {
    state.fuel = Math.min(FUEL_MAX, state.fuel + 26 * dt)
  }

  // Fuel scooping at The Choir: skim the giant's cloud tops.
  const choir = BODIES.find((b) => b.id === 'choir')
  const cd = dist(s.x, s.y, choir.x, choir.y)
  state.scoop = cd < choir.r + 110 && cd > choir.r - 10
  if (state.scoop) {
    state.fuel = Math.min(FUEL_MAX, state.fuel + 9 * dt)
  }

  // Out of fuel while adrift far from help: the mission ends stranded.
  if (state.fuel <= 0 && speed < 12 && !state.docked) {
    state.strandedTimer = (state.strandedTimer ?? 0) + dt
    if (state.strandedTimer > 14) {
      state.phase = 'failed'
      state.endReason = 'Stranded — the Kestrel ran dry 0 km from help. Fuel is a route decision, not a number.'
    }
  } else {
    state.strandedTimer = 0
  }
  if (state.hull <= 0) {
    state.phase = 'failed'
    state.endReason = 'Hull breach — the Kestrel came apart. The Veil keeps its wrecks.'
  }
}

function spawnExhaust(state, dt) {
  const s = state.ship
  const bx = s.x - Math.cos(s.angle) * 16
  const by = s.y - Math.sin(s.angle) * 16
  for (let i = 0; i < 2; i++) {
    state.particles.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(s.angle) * 90 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(s.angle) * 90 + (Math.random() - 0.5) * 40,
      life: 0.5 + Math.random() * 0.3,
      max: 0.8,
      size: 2 + Math.random() * 2.5,
      color: Math.random() < 0.5 ? '#ffb347' : '#7fd4ff',
    })
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320)
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.life -= dt
  }
  state.particles = state.particles.filter((p) => p.life > 0)
}

export function shipSpeed(state) {
  return Math.hypot(state.ship.vx, state.ship.vy)
}

export function fuelPct(state) {
  return clamp(state.fuel / FUEL_MAX, 0, 1)
}

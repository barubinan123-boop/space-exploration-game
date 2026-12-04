// scan.js — the survey loop: hold E near an unscanned anomaly and the scanner
// answers; discoveries reveal relics and caches, so each scan changes the next move.
// Also handles first-approach visits, relic pickups, canisters and asteroid hits.
import { ANOMALIES, RELICS, bodyById, dist } from './world.js'
import { SCAN_RANGE, SCAN_SECONDS, addLog, addScore, collectRelic, completeAnomaly, markVisited, nearestBody, scannableNear, takeCanister } from './state.js'
import { canisterList } from './state.js'

export function updateScan(state, input, dt, asteroids) {
  if (state.phase !== 'playing') return

  // First approach: drifting close to a new world is worth 25 points and a log line.
  const near = nearestBody(state)
  if (near && near.d - near.body.r < 130) markVisited(state, near.body)

  // Scanning: hold E (or the SCAN button) inside range of an unscanned anomaly.
  const target = scannableNear(state)
  if (input.scan && target) {
    if (state.scan.target !== target.anomaly.id) {
      state.scan.target = target.anomaly.id
      state.scan.progress = 0
    }
    state.scan.progress += dt / SCAN_SECONDS
    state.scan.active = true
    if (Math.random() < dt * 6) {
      state.particles.push({
        x: target.body.x + (Math.random() - 0.5) * target.body.r * 1.6,
        y: target.body.y + (Math.random() - 0.5) * target.body.r * 1.6,
        vx: (state.ship.x - target.body.x) * 0.12,
        vy: (state.ship.y - target.body.y) * 0.12,
        life: 0.7,
        max: 0.7,
        size: 1.6,
        color: '#7dffd4',
      })
    }
    if (state.scan.progress >= 1) {
      completeAnomaly(state, target.anomaly)
      state.scan.target = null
      state.scan.progress = 0
      state.scan.active = false
    }
  } else {
    state.scan.active = false
    if (!input.scan) state.scan.progress = Math.max(0, state.scan.progress - dt * 0.8)
    if (!target) state.scan.target = null
  }

  // Relics: revealed by their anomaly, recovered by flying within 70 of them.
  for (const relic of RELICS) {
    if (state.relics[relic.id]) continue
    const an = ANOMALIES.find((a) => a.id === relic.revealedBy)
    if (!an || !state.scanned[an.id]) continue
    if (dist(state.ship.x, state.ship.y, relic.x, relic.y) < 70) collectRelic(state, relic)
  }

  // Fuel canisters.
  for (const can of canisterList()) {
    if (state.canisters[can.id]) continue
    if (dist(state.ship.x, state.ship.y, can.x, can.y) < 46) takeCanister(state, can)
  }

  // The Choir fuel cache, revealed by scanning the storm song.
  if (state.cacheFound && !state.cacheTaken) {
    if (dist(state.ship.x, state.ship.y, 4620, 1180) < 60) {
      state.cacheTaken = true
      state.fuel = Math.min(240, state.fuel + 90)
      addLog(state, 'Fuel cache tapped (+90). The old tanker was worth the detour.', 'fuel')
      addScore(state, 50, 'salvaged the Choir fuel cache')
    }
  }

  // Asteroid hits: fast impacts cost hull and bounce the ship.
  const s = state.ship
  const speed = Math.hypot(s.vx, s.vy)
  for (const rock of asteroids) {
    const d = dist(s.x, s.y, rock.x, rock.y)
    if (d < rock.r + 12) {
      if (speed > 130 && (!state.lastHit || state.time - state.lastHit > 0.9)) {
        state.lastHit = state.time
        state.hull = Math.max(0, state.hull - 12)
        state.shake = 9
        const nx = (s.x - rock.x) / (d || 1)
        const ny = (s.y - rock.y) / (d || 1)
        s.vx = nx * 190 + s.vx * -0.3
        s.vy = ny * 190 + s.vy * -0.3
        addLog(state, `Hull strike in the rocks — hull ${Math.round(state.hull)}%. Slow down in the field.`, 'warn')
      } else if (speed <= 130) {
        // Gentle nudge away so the ship never sticks inside a rock.
        const nx = (s.x - rock.x) / (d || 1)
        const ny = (s.y - rock.y) / (d || 1)
        s.x = rock.x + nx * (rock.r + 13)
        s.y = rock.y + ny * (rock.r + 13)
      }
    }
  }

  // Docked at home with the whole checklist done: the survey is complete.
  if (state.docked) {
    const done = ANOMALIES.every((a) => state.scanned[a.id]) && RELICS.every((r) => state.relics[r.id])
    if (done) {
      const timeBonus = Math.round(state.clock) * 2
      const fuelBonus = Math.round(state.fuel)
      state.score += timeBonus + fuelBonus
      state.phase = 'complete'
      state.endReason = `Survey complete. Time bonus +${timeBonus}, fuel bonus +${fuelBonus}. The Kestrel is home, and the Veil is charted.`
    }
  }
}

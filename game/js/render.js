// render.js — everything the player sees of the Veil: parallax stars, nebulae,
// twelve distinct worlds, the Kestrel, thrust, scan rings and the route trail.
// All art is drawn in code; the game ships no image files.
import { ANOMALIES, BODIES, RELICS, buildSky, mulberry32 } from './world.js'

const sky = buildSky()

function hashStr(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function resizeCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  canvas.width = Math.floor(window.innerWidth * dpr)
  canvas.height = Math.floor(window.innerHeight * dpr)
  canvas.style.width = `${window.innerWidth}px`
  canvas.style.height = `${window.innerHeight}px`
  return dpr
}

export function render(ctx, state, canvas, dpr, asteroids) {
  const w = canvas.width / dpr
  const h = canvas.height / dpr
  const cam = state.camera
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0
  state.shake = Math.max(0, state.shake - 30 * 0.016)

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = '#04060f'
  ctx.fillRect(0, 0, w, h)

  const ox = w / 2 - cam.x * cam.zoom + shakeX
  const oy = h / 2 - cam.y * cam.zoom + shakeY

  drawNebulae(ctx, cam, w, h)
  drawStars(ctx, cam, w, h)

  ctx.save()
  ctx.translate(ox, oy)
  ctx.scale(cam.zoom, cam.zoom)

  drawTrail(ctx, state)
  drawNavLine(ctx, state)
  for (const b of BODIES) drawBody(ctx, state, b)
  drawAsteroids(ctx, asteroids)
  drawCanisters(ctx, state)
  drawRelics(ctx, state)
  drawCache(ctx, state)
  drawParticles(ctx, state)
  if (state.phase !== 'title') drawShip(ctx, state)
  drawScanRing(ctx, state)

  ctx.restore()

  drawEdgeArrow(ctx, state, w, h)
  if (state.flare) drawFlare(ctx, w, h, state)
}

function drawNebulae(ctx, cam, w, h) {
  for (const n of sky.nebulae) {
    const sx = (n.x - cam.x * 0.15) * 0.15 + w / 2 - w * 0.15
    const sy = (n.y - cam.y * 0.15) * 0.15 + h / 2 - h * 0.15
    const r = n.r * 0.16
    if (sx < -r || sx > w + r || sy < -r || sy > h + r) continue
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r)
    g.addColorStop(0, n.color + '55')
    g.addColorStop(1, n.color + '00')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

function drawStars(ctx, cam, w, h) {
  for (const s of sky.stars) {
    const par = [0.25, 0.5, 0.85][s.layer]
    let sx = (s.x - cam.x * par) % 5200
    let sy = (s.y - cam.y * par) % 3800
    if (sx < 0) sx += 5200
    if (sy < 0) sy += 3800
    const px = (sx / 5200) * w
    const py = (sy / 3800) * h
    const tw = 0.55 + 0.45 * Math.sin(clockT + s.tw)
    ctx.globalAlpha = tw
    ctx.fillStyle = s.tint
    ctx.fillRect(px, py, s.size, s.size)
  }
  ctx.globalAlpha = 1
}

let clockT = 0
export function tickClock(dt) {
  clockT += dt
}

function drawTrail(ctx, state) {
  if (state.trail.length < 2) return
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([2, 7])
  ctx.beginPath()
  ctx.moveTo(state.trail[0].x, state.trail[0].y)
  for (const p of state.trail) ctx.lineTo(p.x, p.y)
  ctx.stroke()
  ctx.setLineDash([])
}

function drawNavLine(ctx, state) {
  if (!state.nav) return
  const s = state.ship
  ctx.strokeStyle = 'rgba(125, 255, 212, 0.55)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([6, 8])
  ctx.beginPath()
  ctx.moveTo(s.x, s.y)
  ctx.lineTo(state.nav.x, state.nav.y)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = '#7dffd4'
  ctx.beginPath()
  ctx.arc(state.nav.x, state.nav.y, 5, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '11px monospace'
  ctx.fillText(state.nav.label, state.nav.x + 10, state.nav.y - 8)
}

function drawBody(ctx, state, b) {
  const t = clockT
  // Glow halo.
  const glow = ctx.createRadialGradient(b.x, b.y, b.r * 0.6, b.x, b.y, b.r * 2.4)
  glow.addColorStop(0, b.glow + '2e')
  glow.addColorStop(1, b.glow + '00')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r * 2.4, 0, Math.PI * 2)
  ctx.fill()

  if (b.kind === 'field') {
    ctx.strokeStyle = 'rgba(154, 143, 122, 0.5)'
    ctx.setLineDash([4, 10])
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    label(ctx, b, t)
    return
  }

  if (b.kind === 'hole') {
    // Accretion ring, spinning.
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(t * 0.25)
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ['#8b5cf6', '#c084fc', '#6d28d9'][i]
      ctx.lineWidth = 5 - i
      ctx.globalAlpha = 0.8 - i * 0.2
      ctx.beginPath()
      ctx.ellipse(0, 0, b.r + 26 + i * 9, (b.r + 26 + i * 9) * 0.32, 0, i * 2.1, i * 2.1 + 3.6)
      ctx.stroke()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#000000'
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#8b5cf6'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.stroke()
    label(ctx, b, t)
    return
  }

  if (b.kind === 'station') {
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(t * 0.15)
    ctx.strokeStyle = '#8fd8ff'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(0, 0, b.r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 3
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -b.r)
      ctx.stroke()
    }
    ctx.restore()
    ctx.fillStyle = '#1b3a55'
    ctx.beginPath()
    ctx.arc(b.x, b.y, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8fd8ff'
    ctx.beginPath()
    ctx.arc(b.x, b.y, 6, 0, Math.PI * 2)
    ctx.fill()
    // Docking ring hint.
    ctx.strokeStyle = state.docked ? '#7dffd4' : 'rgba(143, 216, 255, 0.6)'
    ctx.setLineDash([5, 6])
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r + 46, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    label(ctx, b, t)
    return
  }

  if (b.kind === 'derelict') {
    ctx.fillStyle = '#241d33'
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#b8a6c9'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.stroke()
    // Broken hull spars.
    ctx.strokeStyle = '#6f5f8a'
    ctx.lineWidth = 4
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4
      ctx.beginPath()
      ctx.moveTo(b.x + Math.cos(a) * b.r * 0.4, b.y + Math.sin(a) * b.r * 0.4)
      ctx.lineTo(b.x + Math.cos(a) * (b.r + 26), b.y + Math.sin(a) * (b.r + 26))
      ctx.stroke()
    }
    // One blinking emergency light.
    if (Math.sin(t * 2.4) > 0.2) {
      ctx.fillStyle = '#ff5a5a'
      ctx.beginPath()
      ctx.arc(b.x + 18, b.y - 12, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
    label(ctx, b, t)
    return
  }

  if (b.kind === 'probe') {
    ctx.fillStyle = '#c8ccd8'
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(-0.6)
    ctx.fillRect(-16, -3, 32, 6)
    ctx.beginPath()
    ctx.arc(18, 0, 9, -Math.PI / 2.4, Math.PI / 2.4)
    ctx.strokeStyle = '#e8e8e8'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = '#8fd8ff'
    ctx.fillRect(-22, -8, 5, 16)
    ctx.restore()
    if (Math.sin(t * 3) > 0.7) {
      ctx.fillStyle = '#7dffd4'
      ctx.beginPath()
      ctx.arc(b.x + 24, b.y - 2, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    label(ctx, b, t)
    return
  }

  // Round worlds: gradient sphere, craters or bands, atmosphere rim.
  const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r)
  g.addColorStop(0, lighten(b.color))
  g.addColorStop(0.55, b.color)
  g.addColorStop(1, shade(b.color))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
  ctx.fill()

  const rng = mulberry32(hashStr(b.id))
  if (b.kind === 'gas') {
    // Bands.
    ctx.save()
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.clip()
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(120,70,20,0.16)'
      const y = b.y - b.r + (i * 2 * b.r) / 7
      ctx.fillRect(b.x - b.r, y, b.r * 2, b.r / 4.2)
    }
    // Storm spot.
    ctx.fillStyle = 'rgba(200,60,40,0.55)'
    ctx.beginPath()
    ctx.ellipse(b.x + b.r * 0.3, b.y + b.r * 0.25, 26, 13, 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    // Rings.
    ctx.save()
    ctx.translate(b.x, b.y)
    ctx.rotate(-0.32)
    ctx.strokeStyle = 'rgba(232, 201, 122, 0.75)'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.ellipse(0, 0, b.r * 1.75, b.r * 0.42, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(232, 201, 122, 0.35)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.ellipse(0, 0, b.r * 2.0, b.r * 0.5, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    // Scoop zone hint.
    ctx.strokeStyle = 'rgba(125, 255, 212, 0.4)'
    ctx.setLineDash([4, 8])
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r + 110, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
  } else {
    // Craters / surface marks.
    ctx.save()
    ctx.beginPath()
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
    ctx.clip()
    const n = b.kind === 'planet' ? 9 : 6
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2
      const d = rng() * b.r * 0.72
      const cx = b.x + Math.cos(a) * d
      const cy = b.y + Math.sin(a) * d
      const cr = 4 + rng() * b.r * 0.16
      ctx.fillStyle = 'rgba(0,0,0,0.18)'
      ctx.beginPath()
      ctx.arc(cx, cy, cr, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255,255,255,0.10)'
      ctx.beginPath()
      ctx.arc(cx - cr * 0.25, cy - cr * 0.25, cr * 0.6, 0, Math.PI * 2)
      ctx.fill()
    }
    if (b.kind === 'planet' && b.id === 'verdant') {
      ctx.fillStyle = 'rgba(20,90,40,0.35)'
      for (let i = 0; i < 5; i++) {
        const a = rng() * Math.PI * 2
        const d = rng() * b.r * 0.7
        ctx.beginPath()
        ctx.ellipse(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, 22 + rng() * 18, 12 + rng() * 10, rng() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  // Atmosphere rim.
  ctx.strokeStyle = b.glow + '88'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
  ctx.stroke()

  // Unscanned anomaly marker: a pulsing diamond over the body.
  const an = ANOMALIES.find((a) => a.bodyId === b.id && !state.scanned[a.id])
  if (an && state.phase === 'playing') {
    const pulse = 1 + 0.18 * Math.sin(t * 3)
    ctx.save()
    ctx.translate(b.x, b.y - b.r - 26)
    ctx.scale(pulse, pulse)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#ffd166'
    ctx.fillRect(-6, -6, 12, 12)
    ctx.restore()
    ctx.fillStyle = '#ffd166'
    ctx.font = 'bold 11px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('SCAN HERE', b.x, b.y - b.r - 38)
    ctx.textAlign = 'left'
  }

  label(ctx, b, t)
}

function label(ctx, b, t) {
  ctx.fillStyle = 'rgba(230, 240, 255, 0.92)'
  ctx.font = 'bold 13px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(b.name.toUpperCase(), b.x, b.y + b.r + 20)
  ctx.textAlign = 'left'
}

function drawAsteroids(ctx, asteroids) {
  for (const rock of asteroids) {
    ctx.save()
    ctx.translate(rock.x, rock.y)
    ctx.rotate(rock.rot)
    ctx.fillStyle = '#6e6257'
    ctx.strokeStyle = '#8a7d6c'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let i = 0; i < rock.verts; i++) {
      const a = (i / rock.verts) * Math.PI * 2
      const rr = rock.r * (0.78 + 0.28 * Math.abs(Math.sin(rock.seed * 13 + i * 2.7)))
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
}

function drawCanisters(ctx, state) {
  for (const can of [{ id: 'can-1', x: 1150, y: 1250 }, { id: 'can-2', x: 2750, y: 1300 }, { id: 'can-3', x: 4150, y: 2650 }, { id: 'can-4', x: 1500, y: 2450 }]) {
    if (state.canisters[can.id]) continue
    const bob = Math.sin(clockT * 2 + can.x) * 4
    ctx.fillStyle = '#ffd166'
    ctx.fillRect(can.x - 7, can.y - 10 + bob, 14, 20)
    ctx.fillStyle = '#1a1a1a'
    ctx.font = 'bold 10px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('FUEL', can.x, can.y + 3 + bob)
    ctx.textAlign = 'left'
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.6)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(can.x, can.y + bob, 20, 0, Math.PI * 2)
    ctx.stroke()
  }
}

function drawRelics(ctx, state) {
  for (const relic of RELICS) {
    if (state.relics[relic.id]) continue
    const an = ANOMALIES.find((a) => a.id === relic.revealedBy)
    if (!an || !state.scanned[an.id]) continue
    const pulse = 1 + 0.25 * Math.sin(clockT * 4)
    ctx.save()
    ctx.translate(relic.x, relic.y)
    ctx.scale(pulse, pulse)
    ctx.fillStyle = '#ff9de2'
    ctx.beginPath()
    ctx.moveTo(0, -12)
    ctx.lineTo(9, 0)
    ctx.lineTo(0, 12)
    ctx.lineTo(-9, 0)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.fillStyle = '#ff9de2'
    ctx.font = 'bold 11px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(relic.name.toUpperCase(), relic.x, relic.y - 20)
    ctx.textAlign = 'left'
  }
}

function drawCache(ctx, state) {
  if (!state.cacheFound || state.cacheTaken) return
  const x = 4620
  const y = 1180
  ctx.fillStyle = '#ffd166'
  ctx.fillRect(x - 9, y - 6, 18, 12)
  ctx.fillStyle = '#1a1a1a'
  ctx.font = 'bold 9px monospace'
  ctx.textAlign = 'center'
  ctx.fillText('CACHE', x, y + 3)
  ctx.textAlign = 'left'
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max)
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawShip(ctx, state) {
  const s = state.ship
  ctx.save()
  ctx.translate(s.x, s.y)
  ctx.rotate(s.angle)
  // Engine flame while thrusting.
  if (s.thrusting) {
    const fl = 16 + Math.random() * 12
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0)
    fg.addColorStop(0, '#ffd166')
    fg.addColorStop(0.5, '#ff7a3c')
    fg.addColorStop(1, 'rgba(255, 77, 0, 0)')
    ctx.fillStyle = fg
    ctx.beginPath()
    ctx.moveTo(-12, -5)
    ctx.lineTo(-12 - fl, 0)
    ctx.lineTo(-12, 5)
    ctx.closePath()
    ctx.fill()
  }
  // Hull: a survey dart, teal with a gold stripe, unmistakable at a glance.
  ctx.fillStyle = '#dfe9f2'
  ctx.strokeStyle = '#2b4a63'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(20, 0)
  ctx.lineTo(-12, -10)
  ctx.lineTo(-7, 0)
  ctx.lineTo(-12, 10)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#ffb347'
  ctx.fillRect(-2, -2, 8, 4)
  ctx.fillStyle = '#7fd4ff'
  ctx.beginPath()
  ctx.arc(8, 0, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Docking / scooping beam.
  if (state.docked || state.scoop) {
    ctx.strokeStyle = state.docked ? 'rgba(125, 255, 212, 0.7)' : 'rgba(255, 209, 102, 0.7)'
    ctx.lineWidth = 2
    ctx.setLineDash([4, 5])
    ctx.beginPath()
    ctx.moveTo(s.x, s.y)
    const target = state.docked ? BODIES[0] : BODIES.find((b) => b.id === 'choir')
    ctx.lineTo(target.x, target.y)
    ctx.stroke()
    ctx.setLineDash([])
  }
}

function drawScanRing(ctx, state) {
  if (!state.scan.active || !state.scan.target) return
  const an = ANOMALIES.find((a) => a.id === state.scan.target)
  if (!an) return
  const b = BODIES.find((x) => x.id === an.bodyId)
  const p = state.scan.progress
  ctx.strokeStyle = '#7dffd4'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r + 24, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(125, 255, 212, 0.35)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(b.x, b.y, b.r + 24, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#7dffd4'
  ctx.font = 'bold 12px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`SCANNING ${Math.round(p * 100)}% — ${an.title.toUpperCase()}`, b.x, b.y - b.r - 52)
  ctx.textAlign = 'left'
}

function drawEdgeArrow(ctx, state, w, h) {
  if (state.phase !== 'playing') return
  const next = ANOMALIES.find((a) => !state.scanned[a.id])
  if (!next) return
  const b = BODIES.find((x) => x.id === next.bodyId)
  const cam = state.camera
  const sx = (b.x - cam.x) * cam.zoom + w / 2
  const sy = (b.y - cam.y) * cam.zoom + h / 2
  if (sx > 40 && sx < w - 40 && sy > 40 && sy < h - 40) return
  const cx = Math.max(50, Math.min(w - 50, sx))
  const cy = Math.max(50, Math.min(h - 50, sy))
  const ang = Math.atan2(sy - cy, sx - cx)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(ang)
  ctx.fillStyle = '#ffd166'
  ctx.beginPath()
  ctx.moveTo(14, 0)
  ctx.lineTo(-8, -9)
  ctx.lineTo(-8, 9)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#ffd166'
  ctx.font = 'bold 11px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(next.title.toUpperCase(), cx, cy + 26)
  ctx.textAlign = 'left'
}

function drawFlare(ctx, w, h, state) {
  const left = state.flare.until - state.time
  ctx.fillStyle = `rgba(255, 90, 60, ${0.05 + 0.03 * Math.sin(clockT * 6)})`
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#ffb0a0'
  ctx.font = 'bold 14px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(`SOLAR FLARE — SHIELD YOUR SCANS — ${Math.ceil(left)}s`, w / 2, 116)
  ctx.textAlign = 'left'
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.min(255, ((n >> 16) & 255) + 70)
  const g = Math.min(255, ((n >> 8) & 255) + 70)
  const b = Math.min(255, (n & 255) + 70)
  return `rgb(${r},${g},${b})`
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16)
  const r = Math.max(0, ((n >> 16) & 255) - 60)
  const g = Math.max(0, ((n >> 8) & 255) - 60)
  const b = Math.max(0, (n & 255) - 60)
  return `rgb(${r},${g},${b})`
}

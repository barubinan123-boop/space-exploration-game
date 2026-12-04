// minimap.js — the sector at a glance: every world, the Kestrel, the nav marker,
// and which anomalies are still unscanned. Clicking it sets a nav target.
import { BODIES, RELICS, WORLD_H, WORLD_W } from './world.js'
import { ANOMALIES } from './world.js'

export function drawMinimap(canvas, state) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  const sx = w / WORLD_W
  const sy = h / WORLD_H
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(4, 10, 24, 0.85)'
  ctx.fillRect(0, 0, w, h)

  // Sector border.
  ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)'
  ctx.lineWidth = 1
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1)

  for (const b of BODIES) {
    const x = b.x * sx
    const y = b.y * sy
    const r = Math.max(2, b.r * sx)
    ctx.fillStyle = b.color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    if (b.kind === 'station') {
      ctx.strokeStyle = '#8fd8ff'
      ctx.beginPath()
      ctx.arc(x, y, r + 3, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  // Unscanned anomalies blink gold; relics, once revealed, show pink.
  for (const a of ANOMALIES) {
    if (state.scanned[a.id]) continue
    const b = BODIES.find((x) => x.id === a.bodyId)
    const pulse = 2 + Math.sin(Date.now() / 300) * 1
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.arc(b.x * sx, b.y * sy, pulse + 2, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const relic of RELICS) {
    if (state.relics[relic.id]) continue
    const an = ANOMALIES.find((a) => a.id === relic.revealedBy)
    if (!an || !state.scanned[an.id]) continue
    ctx.fillStyle = '#ff9de2'
    ctx.beginPath()
    ctx.arc(relic.x * sx, relic.y * sy, 3.5, 0, Math.PI * 2)
    ctx.fill()
  }

  // Nav marker.
  if (state.nav) {
    ctx.strokeStyle = '#7dffd4'
    ctx.beginPath()
    ctx.arc(state.nav.x * sx, state.nav.y * sy, 5, 0, Math.PI * 2)
    ctx.stroke()
  }

  // The Kestrel, white and unmistakable.
  const kx = state.ship.x * sx
  const ky = state.ship.y * sy
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(kx, ky, 3.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(kx, ky, 6.5, 0, Math.PI * 2)
  ctx.stroke()
}

// Convert a minimap click into a world position for the nav marker.
export function minimapToWorld(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect()
  const fx = (clientX - rect.left) / rect.width
  const fy = (clientY - rect.top) / rect.height
  return { x: fx * WORLD_W, y: fy * WORLD_H }
}

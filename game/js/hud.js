// hud.js — every DOM panel: the top bar (clock, score, fuel, hull, speed), the
// mission checklist, the discovery log, the scan readout and the centre toast.
// The canvas draws the world; this file draws the interface that fits the fiction.
import { ANOMALIES, RELICS, bodyById } from './world.js'
import { formatClock, formatLogTime, relicCount, scannedCount } from './state.js'
import { fuelPct, shipSpeed } from './ship.js'

export function buildHud(document) {
  return {
    clock: document.getElementById('hud-clock'),
    score: document.getElementById('hud-score'),
    fuelBar: document.getElementById('hud-fuel-bar'),
    fuelText: document.getElementById('hud-fuel-text'),
    hullBar: document.getElementById('hud-hull-bar'),
    hullText: document.getElementById('hud-hull-text'),
    speed: document.getElementById('hud-speed'),
    checklist: document.getElementById('hud-checklist'),
    logList: document.getElementById('hud-log'),
    scanPanel: document.getElementById('hud-scan'),
    scanTitle: document.getElementById('hud-scan-title'),
    scanBar: document.getElementById('hud-scan-bar'),
    scanHint: document.getElementById('hud-scan-hint'),
    toast: document.getElementById('hud-toast'),
    status: document.getElementById('hud-status'),
    nav: document.getElementById('hud-nav'),
  }
}

export function updateHud(hud, state) {
  hud.clock.textContent = formatClock(state.clock)
  hud.clock.classList.toggle('urgent', state.clock < 120)
  hud.score.textContent = String(state.score)
  const fp = fuelPct(state)
  hud.fuelBar.style.width = `${Math.round(fp * 100)}%`
  hud.fuelBar.classList.toggle('low', fp < 0.25)
  hud.fuelText.textContent = `${Math.round(state.fuel)} / 240`
  hud.hullBar.style.width = `${Math.round(state.hull)}%`
  hud.hullBar.classList.toggle('low', state.hull < 30)
  hud.hullText.textContent = `${Math.round(state.hull)}%`
  hud.speed.textContent = `${Math.round(shipSpeed(state))} m/s`

  // Status line: docked, scooping, stranded warning, or flying.
  let status = 'SURVEYING THE VEIL'
  if (state.docked) status = 'DOCKED — REFUELLING'
  else if (state.scoop) status = 'SCOOPING FUEL — THE CHOIR'
  else if (state.fuel < 40) status = 'LOW FUEL — FIND A CANISTER OR DOCK'
  else if (state.fuel <= 0) status = 'STRANDED — NO FUEL'
  hud.status.textContent = status
  hud.status.classList.toggle('warn', state.fuel < 40 || state.docked || state.scoop)

  // Nav readout.
  hud.nav.textContent = state.nav ? `NAV → ${state.nav.label}` : 'NAV — click the minimap to set a course'

  updateChecklist(hud, state)
  updateLog(hud, state)
  updateScanPanel(hud, state)

  // Centre toast.
  if (state.toast && state.time < state.toast.until) {
    hud.toast.textContent = state.toast.text
    hud.toast.classList.add('show')
  } else {
    hud.toast.classList.remove('show')
  }
}

let lastChecklistKey = ''
function updateChecklist(hud, state) {
  const key = `${scannedCount(state)}-${relicCount(state)}-${state.docked}`
  if (key === lastChecklistKey) return
  lastChecklistKey = key
  const lines = []
  lines.push('<div class="check-head">SURVEY — 8 ANOMALIES</div>')
  for (const a of ANOMALIES) {
    const done = state.scanned[a.id]
    lines.push(`<div class="check-line${done ? ' done' : ''}">${done ? '☑' : '☐'} ${a.title}</div>`)
  }
  lines.push('<div class="check-head">RELICS — 3 TO RECOVER</div>')
  for (const r of RELICS) {
    const got = state.relics[r.id]
    const known = state.scanned[r.revealedBy]
    const label = got ? r.name : known ? `${r.name} — located` : '??? — scan to reveal'
    lines.push(`<div class="check-line${got ? ' done' : ''}">${got ? '☑' : '☐'} ${label}</div>`)
  }
  lines.push(`<div class="check-head">RETURN — DOCK AT MERIDIAN GATE</div>`)
  lines.push(`<div class="check-line">${scannedCount(state)}/8 scanned · ${relicCount(state)}/3 relics</div>`)
  hud.checklist.innerHTML = lines.join('')
}

let lastLogKey = ''
function updateLog(hud, state) {
  const key = state.log.length + (state.log[0] ? state.log[0].text : '')
  if (key === lastLogKey) return
  lastLogKey = key
  const rows = state.log.slice(0, 6).map((e) => {
    const cls = e.kind === 'discovery' ? 'log-discovery' : e.kind === 'relic' ? 'log-relic' : e.kind === 'warn' ? 'log-warn' : e.kind === 'score' ? 'log-score' : e.kind === 'fuel' ? 'log-fuel' : e.kind === 'clue' ? 'log-clue' : ''
    return `<div class="log-line ${cls}"><span class="log-time">${formatLogTime(e.t)}</span> ${escapeHtml(e.text)}</div>`
  })
  hud.logList.innerHTML = rows.join('') || '<div class="log-line">No discoveries yet. Fly to a gold diamond and hold E to scan.</div>'
}

function updateScanPanel(hud, state) {
  const s = state.scan
  if (s.active && s.target) {
    const an = ANOMALIES.find((a) => a.id === s.target)
    hud.scanTitle.textContent = `SCANNING — ${an.title.toUpperCase()}`
    hud.scanBar.style.width = `${Math.round(s.progress * 100)}%`
    hud.scanHint.textContent = 'Hold E… the scanner is answering.'
    hud.scanPanel.classList.add('active')
    return
  }
  // Nearest unscanned anomaly, for the hint line.
  let best = null
  let bestD = Infinity
  for (const a of ANOMALIES) {
    if (state.scanned[a.id]) continue
    const b = bodyById(a.bodyId)
    const d = Math.hypot(b.x - state.ship.x, b.y - state.ship.y) - b.r
    if (d < bestD) {
      bestD = d
      best = a
    }
  }
  hud.scanPanel.classList.remove('active')
  if (best) {
    hud.scanTitle.textContent = `NEXT SCAN — ${best.title.toUpperCase()}`
    hud.scanBar.style.width = '0%'
    hud.scanHint.textContent = bestD < 340 ? 'In range — hold E to scan.' : `${Math.round(bestD)} m away — follow the gold arrow.`
  } else {
    hud.scanTitle.textContent = 'ALL 8 ANOMALIES SURVEYED'
    hud.scanBar.style.width = '100%'
    hud.scanHint.textContent = 'Recover the relics, then dock at Meridian Gate.'
  }
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

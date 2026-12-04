// audio.js — all sound is synthesised live with WebAudio: no audio files, no
// network. A tiny synth for scan pings, discovery chimes, alarms and thrust hum.
let ctx = null
let muted = false
let thrustNodes = null

export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
    } catch {
      ctx = null
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume()
  return ctx
}

export function toggleMute() {
  muted = !muted
  if (muted) stopThrust()
  return muted
}

export function isMuted() {
  return muted
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensureAudio()) return
  const t0 = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur)
  gain.gain.setValueAtTime(0, t0)
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

export function playScanPing() {
  tone(880, 0.12, 'sine', 0.06, 1320)
}

export function playDiscovery() {
  tone(523.25, 0.22, 'sine', 0.12)
  tone(659.25, 0.22, 'sine', 0.12, null, 0.09)
  tone(783.99, 0.4, 'sine', 0.12, null, 0.18)
}

export function playRelic() {
  tone(392, 0.25, 'triangle', 0.12)
  tone(523.25, 0.25, 'triangle', 0.12, null, 0.12)
  tone(659.25, 0.5, 'triangle', 0.12, null, 0.24)
}

export function playAlarm() {
  tone(220, 0.3, 'square', 0.05, 180)
}

export function playClick() {
  tone(660, 0.06, 'sine', 0.07)
}

export function playDock() {
  tone(440, 0.3, 'sine', 0.09, 660)
  tone(660, 0.4, 'sine', 0.08, null, 0.15)
}

export function startThrust() {
  if (muted || !ensureAudio() || thrustNodes) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(52, ctx.currentTime)
  gain.gain.setValueAtTime(0.0, ctx.currentTime)
  gain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 0.12)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(320, ctx.currentTime)
  osc.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  thrustNodes = { osc, gain }
}

export function stopThrust() {
  if (!thrustNodes) return
  const { osc, gain } = thrustNodes
  thrustNodes = null
  try {
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.1)
    osc.stop(ctx.currentTime + 0.15)
  } catch {
    // Already stopped; nothing to do.
  }
}

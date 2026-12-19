import { tracks } from './tracks.js'

const library = new Map(tracks.map(t => [t.id, t]))
const clamp = n => Math.max(0, Math.min(1, n))
function preference(key, fallback) {
  try {
    const saved = localStorage.getItem('combat.' + key)
    if (saved !== null && Number.isFinite(+saved)) return clamp(+saved)
  } catch { /* Private browsing */ }
  return fallback
}
function save(key, value) {
  try { localStorage.setItem('combat.' + key, String(value)) } catch { /* Optional */ }
}

export function trackFor(state) {
  if (state?.phase === 'fight' || state?.phase === 'between') return 'fight-' + state.stage
  if (state?.phase === 'lobby') return 'lobby'
  if (state?.phase !== 'over') return 'select'
  if (state.draw) return 'draw'
  if (state.mode === 'teams') return 'team'
  return state.players.find(p => p.id === state.winningSide)?.fighter
}

let volume = preference('music', .55), muted = !!preference('mute', 0)
let context, bus, active, request, preloadTimer
let scene = 'select', inDeck = false, preview = null

function mix() {
  if (!bus) return
  const level = inDeck ? .94 : scene.startsWith('fight-') ? .44 : ['select','lobby'].includes(scene) ? .57 : .9
  bus.gain.setTargetAtTime(muted ? 0 : level * volume, context.currentTime, .025)
}

function stop(fade = .12) {
  clearTimeout(preloadTimer)
  request?.abort()
  if (!active) return
  const { source, gain } = active
  active = null
  source.onended = null
  const now = context.currentTime
  gain.gain.cancelScheduledValues(now)
  gain.gain.setTargetAtTime(0, now, fade / 5)
  source.stop(now + fade)
}

async function load(id, signal) {
  const response = await fetch(library.get(id).file, { signal })
  if (!response.ok) throw Error('Unavailable track')
  const bytes = await response.arrayBuffer()
  return context.decodeAudioData(bytes)
}

function start(id, buffer, at, manual) {
  const track = library.get(id)
  const source = context.createBufferSource(), gain = context.createGain()
  const loop = !manual && (track.kind === 'menu' || id === 'overtime')
  source.buffer = buffer
  source.loop = loop
  source.loopStart = track.start
  source.loopEnd = track.end
  source.connect(gain).connect(bus)
  const started = context.currentTime
  gain.gain.setValueAtTime(0, started)
  gain.gain.linearRampToValueAtTime(1, started + .04)
  active = { source, gain, started, at, id }
  source.start(started, at, loop ? undefined : track.end - at)
  // Load the longer instrumental only when the round outlasts most of its opening vocal.
  const follow = !manual && id.startsWith('fight-')
  let next
  if (follow) preloadTimer = setTimeout(() => {
    next = load('overtime', request.signal).catch(() => null)
  }, Math.max(0, track.end - at - 6) * 1000)
  source.onended = async () => {
    if (active?.source !== source) return
    if (manual) {
      preview.at = track.end
      preview.playing = false
    }
    if (follow) {
      const buffer = await next
      if (active?.source !== source) return
      if (buffer) return start('overtime', buffer, library.get('overtime').start, false)
      return background('overtime')
    }
    active = null
  }
}

async function play(id, manual = false) {
  stop(manual ? .045 : .15)
  mix()
  if (!context || (!manual && (muted || !volume || inDeck))) return
  request = new AbortController()
  const { signal } = request
  try {
    const buffer = manual && preview.buffer || await load(id, signal)
    if (signal.aborted) return
    if (manual) {
      preview.buffer = buffer
      preview.playing = true
    }
    start(id, buffer, manual ? preview.at : library.get(id).start, manual)
  } catch (err) {
    if (!signal.aborted) {
      if (manual) preview.playing = false
      throw err
    }
  }
}
function background(id = scene) {
  play(id).catch(() => { /* Music failures must never interrupt the match. */ })
}
function position() {
  if (!preview) return 0
  return active ? Math.min(preview.duration, active.at + (context.currentTime - active.started)) : preview.at
}

export const music = {
  tracks,
  get volume() { return volume },
  get muted() { return muted },
  get current() { return active?.id },
  unlock(ctx, silent) {
    if (context) return
    context = ctx
    bus = context.createGain()
    bus.gain.value = 0
    bus.connect(context.destination)
    if (!silent) background()
  },
  setMuted(value) {
    muted = value
    save('mute', +value)
    mix()
    if (!muted && !active && !inDeck) background()
  },
  setVolume(value) {
    volume = clamp(value)
    save('music', volume)
    mix()
    if (volume && !active && !inDeck) background()
  },
  scene(state) {
    const next = trackFor(state)
    if (next === scene && next?.startsWith('fight-')) return
    scene = next
    if (!inDeck) background()
  },
  openPreview() {
    inDeck = true
    stop()
  },
  preview(id) {
    if (!context) throw Error('Audio unavailable')
    preview = { id, playing: true, at: 0, duration: library.get(id).end }
    return play(id, true)
  },
  togglePreview() {
    if (preview.playing) {
      preview.at = position()
      preview.playing = false
      stop(.04)
    } else {
      if (preview.at >= preview.duration) preview.at = 0
      return play(preview.id, true)
    }
  },
  seek(seconds) {
    if (!preview?.buffer) return
    preview.at = Math.max(0, Math.min(seconds, preview.duration))
    if (preview.at === preview.duration) {
      preview.playing = false
      stop(.04)
    } else if (preview.playing) play(preview.id, true)
  },
  previewState() {
    return { id: preview?.id, playing: !!preview?.playing, loaded: !!preview?.buffer, position: position(), duration: preview?.duration || 0 }
  },
  endPreview() {
    preview = null
    inDeck = false
    background()
  }
}

export const mixEffects = {
  volume: preference('effects', .82),
  setVolume(value) {
    this.volume = clamp(value)
    save('effects', this.volume)
    this.onchange?.()
  }
}

import { drawFighterPreview, loadPortrait } from './arena.js'
import { costume } from './costumes.js'

// Walk the roster two seats at a time. The odd final seat pairs with the
// opener, so the next pass also gives everyone a new opponent and side.
export function rotateBill(roster, preview) {
  const bill = document.querySelector('#bill')
  const poster = bill.closest('.poster')
  const pause = document.querySelector('#billPause')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let index = 0, generation = 0, timer, visible = true, paused = motion.matches
  function schedule() {
    clearTimeout(timer)
    pause.textContent = paused ? '▶' : 'Ⅱ'
    pause.setAttribute('aria-label', (paused ? 'Play' : 'Pause') + ' featured fighters')
    if (!paused && visible && !document.hidden) timer = setTimeout(next, 6200)
  }
  function side(fighter, right, original) {
    const button = document.createElement('button')
    button.className = right ? 'challenger right' : 'challenger'
    button.dataset.id = fighter.id
    button.setAttribute('aria-label', 'Watch ' + fighter.name + ' special')
    button.setAttribute('aria-haspopup','dialog')
    button.onclick = () => preview(fighter)
    if (!original) {
      const canvas = document.createElement('canvas')
      canvas.width = 840
      canvas.height = 480
      const ctx = canvas.getContext('2d')
      const { build, height } = costume(fighter.id)
      const scale = 4.55
      const top = 111 * height + 24 + 64 + (build - .85) * 14
      ctx.setTransform(scale, 0, 0, scale, 345, (top + 2) * scale)
      drawFighterPreview(ctx, fighter, 'idle', 0, .47)
      button.append(canvas)
    }
    const name = document.createElement('span')
    name.textContent = fighter.shortName || fighter.name
    button.append(name)
    return button
  }
  async function show() {
    const request = ++generation
    const pair = [roster[index], roster[(index + 1) % roster.length]]
    const original = pair[0].id === 'big-jay-oakerson' && pair[1].id === 'luis-j-gomez'
    if (!original) {
      try { await Promise.all(pair.map(loadPortrait)) }
      catch { if (request === generation) schedule(); return }
    }
    if (request !== generation) return
    bill.classList.toggle('illustrated', !original)
    bill.replaceChildren(...pair.map((f, i) => side(f, i, original)))
    schedule()
  }
  function next() {
    index = (index + 2) % roster.length
    show()
  }
  pause.onclick = () => { paused = !paused; schedule() }
  document.querySelector('#billNext').onclick = next
  motion.onchange = () => { paused = motion.matches; schedule() }
  document.addEventListener('visibilitychange', schedule)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  }).observe(poster)
  show()
}

// Each row follows the seven gameplay input bits. The second row is either
// Combat's local guest or the arcade's four alternate movement keys.
export const defaults = Object.freeze({
  combat: Object.freeze(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyV','KeyB',
    'KeyA','KeyD','KeyW','KeyS','KeyF','KeyG','KeyH']),
  arcade: Object.freeze(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyV','KeyB',
    'KeyA','KeyD','KeyW','KeyS'])
})

const labels = new Map(Object.entries({
  ArrowLeft:'←', ArrowRight:'→', ArrowUp:'↑', ArrowDown:'↓',
  ShiftLeft:'L Shift', ShiftRight:'R Shift', Backspace:'Backspace',
  Minus:'-', Equal:'=', BracketLeft:'[', BracketRight:']', Backslash:'\\',
  Semicolon:';', Quote:"'", Comma:',', Period:'.', Slash:'/', Backquote:'`',
  NumpadAdd:'Num +', NumpadSubtract:'Num -', NumpadMultiply:'Num ×',
  NumpadDivide:'Num /', NumpadDecimal:'Num .', NumpadEnter:'Num Enter'
}))
export function allowedKey(code) {
  return typeof code === 'string' && (labels.has(code) ||
    /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Space|Enter|Home|End|PageUp|PageDown|Insert|Delete)$/.test(code))
}
export function keyLabel(code) {
  return labels.get(code) || code.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ')
}
export function validKeys(value) {
  return value && Object.keys(value).length === 2 && Object.entries(defaults).every(([game, keys]) => {
    const row = value[game]
    return Array.isArray(row) && row.length === keys.length && row.every(allowedKey) && new Set(row).size === row.length
  })
}

export let keyboard = defaults
export function sameKeys(a, b) {
  return Object.keys(defaults).every(game => a[game].every((code, i) => code === b[game][i]))
}
export function applyKeys(value) {
  const next = validKeys(value) ? value : defaults
  if (sameKeys(keyboard, next)) return
  keyboard = next
  window.dispatchEvent(new Event('keymapchange'))
}

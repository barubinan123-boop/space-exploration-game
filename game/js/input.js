// input.js — keyboard and mouse, in one place. Keys are read as a plain object
// the ship and scanner consume every frame; clicks go to the HUD buttons.
export function createInput() {
  return {
    thrust: false,
    brake: false,
    left: false,
    right: false,
    scan: false,
    keys: new Set(),
  }
}

const KEYMAP = {
  KeyW: 'thrust',
  ArrowUp: 'thrust',
  KeyS: 'brake',
  ArrowDown: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'scan',
}

export function bindInput(input, hooks) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return
    input.keys.add(e.code)
    const field = KEYMAP[e.code]
    if (field) {
      input[field] = true
      e.preventDefault()
    }
    if (e.code === 'KeyM') hooks.onMute()
    if (e.code === 'KeyP') hooks.onPause()
    if (e.code === 'KeyR') hooks.onRestart()
    if (e.code === 'Enter') hooks.onConfirm()
    if (e.code === 'Escape') hooks.onEscape()
  })
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code)
    const field = KEYMAP[e.code]
    if (field) input[field] = false
  })
  window.addEventListener('blur', () => {
    input.thrust = false
    input.brake = false
    input.left = false
    input.right = false
    input.scan = false
  })
}

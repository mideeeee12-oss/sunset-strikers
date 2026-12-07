// Keyboard and mouse input. The game is played with WASD or the arrow keys
// to move, Shift to sprint, Space (hold to charge) to shoot, X or a mouse
// click to pass, Enter to start, P to pause and M to mute.
export const KEY_UP = ['KeyW', 'ArrowUp'];
export const KEY_DOWN = ['KeyS', 'ArrowDown'];
export const KEY_LEFT = ['KeyA', 'ArrowLeft'];
export const KEY_RIGHT = ['KeyD', 'ArrowRight'];

export function makeInput() {
  return {
    keys: new Set(),
    /** Mouse position in canvas pixels. */
    mouse: { x: 0, y: 0, inside: false },
    /** True on the frame a pass click lands. */
    passClicked: false,
    /** True while Space is held (shoot charge). */
    shootHeld: false,
    pressed: new Set(),
  };
}

/** Attach listeners to `element` (the canvas) and the window. */
export function bindInput(input, element) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressed.add(event.code);
    input.keys.add(event.code);
    if (event.code === 'Space') input.shootHeld = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
    if (event.code === 'Space') input.shootHeld = false;
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.shootHeld = false;
  });
  element.addEventListener('mousemove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * element.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * element.height;
    input.mouse.inside = true;
  });
  element.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    const rect = element.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * element.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * element.height;
    input.mouse.inside = true;
    input.passClicked = true;
  });
}

/** Movement direction from the held keys, normalised, or null. */
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (KEY_LEFT.some((code) => input.keys.has(code))) x -= 1;
  if (KEY_RIGHT.some((code) => input.keys.has(code))) x += 1;
  if (KEY_UP.some((code) => input.keys.has(code))) y -= 1;
  if (KEY_DOWN.some((code) => input.keys.has(code))) y += 1;
  if (x === 0 && y === 0) return null;
  const length = Math.hypot(x, y);
  return { x: x / length, y: y / length };
}

/** True while either Shift key is held. */
export function sprintHeld(input) {
  return input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
}

/** True once for a key pressed since the last frame; consumes it. */
export function consumePress(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

/** Clear the per-frame flags after the frame has read them. */
export function endFrame(input) {
  input.pressed.clear();
  input.passClicked = false;
}

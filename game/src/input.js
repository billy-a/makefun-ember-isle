// Keyboard and mouse: WASD or arrows to move, Shift to sprint, mouse click
// to swing the hatchet, E to gather or sleep, 1-4 to build and cook, Q to
// eat a berry, F for a cooked meal, P or Escape to pause, Space to confirm.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let clicked = false;
  let actions = 0;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    if (event.button === 0) clicked = true;
    actions |= ACTION_CONFIRM;
  }
  function onBlur() {
    keys.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Movement vector for this frame, from the held keys. */
    move() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const v = MOVE_KEYS[code];
        if (v) {
          x += v[0];
          y += v[1];
        }
      }
      return { x, y, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') };
    },
    mouse() {
      return { x: mouseX, y: mouseY };
    },
    /** One-shot actions since the last call: click, E, Q, F, 1-4, Space, P. */
    takeShots() {
      const shots = {
        swing: clicked,
        gather: pressed.has('KeyE'),
        eat: pressed.has('KeyQ'),
        eatMeal: pressed.has('KeyF'),
        cook: pressed.has('Digit4'),
        build: pressed.has('Digit1') ? 'campfire' : pressed.has('Digit2') ? 'shelter' : pressed.has('Digit3') ? 'torch' : null,
      };
      clicked = false;
      pressed.clear();
      return shots;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

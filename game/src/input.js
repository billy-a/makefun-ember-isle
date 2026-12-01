// Keyboard, mouse and touch. WASD/arrows to move, Shift to sprint, click
// to swing, E to gather/sleep, 1-4 to build and cook, Q/F to eat, X to
// toggle shake, P/Esc to pause, Space to confirm. Touch: tap anywhere to
// walk there (tap a palm, rock or bush to walk to it and act on it), and
// big on-screen buttons for swing / gather / eat. Presses made during a
// swing cooldown are buffered for 0.15 s instead of being dropped.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const BUFFER_MS = 150;

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mouseSeen = false;
  let clicked = false;
  let actions = 0;
  // Tap-to-move target in canvas pixels, plus what the tap was aimed at.
  let tapTarget = null;
  let tapAction = null; // 'swing' | 'gather' | null
  let bufferedSwingAt = 0;
  let bufferedGatherAt = 0;

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  }
  function onKeyUp(event) { keys.delete(event.code); }
  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function onMouseMove(event) {
    const p = canvasPos(event);
    mouseX = p.x; mouseY = p.y; mouseSeen = true;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    if (event.button === 0) { clicked = true; bufferedSwingAt = performance.now(); }
    actions |= ACTION_CONFIRM;
  }
  function onTouchStart(event) {
    event.preventDefault();
    const touch = event.changedTouches[0];
    const p = canvasPos(touch);
    mouseX = p.x; mouseY = p.y; mouseSeen = true;
    tapTarget = p;
    tapAction = null;
    actions |= ACTION_CONFIRM;
  }
  function onBlur() { keys.clear(); }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });

  return {
    move() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const v = MOVE_KEYS[code];
        if (v) { x += v[0]; y += v[1]; }
      }
      return { x, y, sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') };
    },
    mouse() { return { x: mouseX, y: mouseY, seen: mouseSeen }; },
    tap() {
      // The tap target is consumed by main.js once it has been read.
      return tapTarget ? { ...tapTarget, action: tapAction } : null;
    },
    setTapAction(action) { tapAction = action; },
    clearTap() { tapTarget = null; tapAction = null; },
    // Touch buttons call these directly.
    pressGather() { pressed.add('KeyE'); bufferedGatherAt = performance.now(); },
    pressSwing() { clicked = true; bufferedSwingAt = performance.now(); },
    pressEat() { pressed.add('KeyQ'); },
    takeShots() {
      const now = performance.now();
      const shots = {
        swing: clicked || (bufferedSwingAt > 0 && now - bufferedSwingAt < BUFFER_MS),
        gather: pressed.has('KeyE') || (bufferedGatherAt > 0 && now - bufferedGatherAt < BUFFER_MS),
        eat: pressed.has('KeyQ'),
        eatMeal: pressed.has('KeyF'),
        cook: pressed.has('Digit4'),
        shakeToggle: pressed.has('KeyX'),
        build: pressed.has('Digit1') ? 'campfire' : pressed.has('Digit2') ? 'shelter' : pressed.has('Digit3') ? 'torch' : null,
      };
      clicked = false;
      pressed.clear();
      if (shots.swing) bufferedSwingAt = 0;
      if (shots.gather) bufferedGatherAt = 0;
      return shots;
    },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}

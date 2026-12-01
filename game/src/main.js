// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Five screens: title, play, paused,
// game over and win.
//
// ?seed=N fixes the island. ?shot=day|dusk|night|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?debug=1 exposes window.__ember.
import { BEST_KEY, STEP, VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BANISH, EVENT_CHOP, EVENT_COOK, EVENT_CRAFT,
  EVENT_DAY, EVENT_DENIED, EVENT_EAT, EVENT_HURT, EVENT_NIGHT,
  EVENT_OVER, EVENT_PICKUP, EVENT_SLEEP, EVENT_WIN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';
import { FEEL } from './config.js';

// The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped.
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld((s) => createRandom(s), seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* best then lasts this visit */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  if (params.get('debug') === '1') {
    window.__ember = { world, get screen() { return screen; } };
  }
  // Touch buttons (shown on coarse pointers) drive the same input paths.
  const wireBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', (e) => { e.preventDefault(); fn(); });
  };
  wireBtn('btn-swing', () => input.pressSwing());
  wireBtn('btn-gather', () => input.pressGather());
  wireBtn('btn-eat', () => input.pressEat());
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    document.body.classList.add('touch');
  }

  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Hit-stop: a real-time freeze after an impact, newest hit owns the restore.
  let hitStopUntil = 0;

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survive three days on Ember Isle.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(`The isle claims you. Score ${world.state.score}. Best ${best}.`);
  }
  function winGame() {
    screen = SCREEN_WIN;
    audio.win();
    if (world.state.score > best) { best = world.state.score; saveBest(best); }
    announce(`You survived Ember Isle! Score ${world.state.score}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & (EVENT_CRAFT | EVENT_COOK)) audio.craft();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HURT) audio.hurt();
    if (events & EVENT_BANISH) audio.banish();
    if (events & EVENT_NIGHT) audio.night();
    if (events & EVENT_DAY) audio.day();
    if (events & EVENT_DENIED) audio.denied();
    renderer.feedback(events, world.state.lastHit);
    const now = performance.now();
    if (events & EVENT_BANISH) hitStopUntil = Math.max(hitStopUntil, now + FEEL.banish.hitStopMs);
    else if (events & EVENT_HURT) hitStopUntil = Math.max(hitStopUntil, now + FEEL.hurt.hitStopMs);
    else if (events & EVENT_CHOP) hitStopUntil = Math.max(hitStopUntil, now + FEEL.chop.hitStopMs);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_WIN) winGame();
    else if (events & EVENT_SLEEP) announce(`Day ${world.state.day} dawns.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_WIN) {
      world.state.won = false;
      screen = SCREEN_PLAY;
      announce('You keep wandering the isle.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  // Tap-to-move: a tap on the canvas walks the castaway there; a tap on a
  // palm, rock or bush walks there and acts on arrival.
  function tapControl() {
    const tap = input.tap();
    if (!tap) return null;
    const p = world.state.player;
    const scale = canvas.width / VIEW_WIDTH;
    // Convert canvas pixels back to world coordinates via the camera centre.
    const camX = Math.max(-420, Math.min(420, p.x));
    const camY = Math.max(-320, Math.min(320, p.y));
    const wx = (tap.x / (canvas.clientWidth / VIEW_WIDTH) - VIEW_WIDTH / 2) + camX;
    const wy = (tap.y / (canvas.clientHeight / VIEW_HEIGHT) - VIEW_HEIGHT / 2) + camY;
    const dx = wx - p.x;
    const dy = wy - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) { input.clearTap(); return null; }
    let action = null;
    const near = (list, r) => list.find((n) => Math.hypot(n.x - wx, n.y - wy) < r);
    if (near(world.state.trees.filter((t) => t.alive), 40)) action = 'swing';
    else if (near(world.state.rocks.filter((r) => r.alive), 40)) action = 'swing';
    else if (near(world.state.bushes.filter((b) => b.berries > 0), 40)) action = 'gather';
    else if (near(world.state.shelters, 50)) action = 'gather';
    if (d < 56 && action) {
      input.clearTap();
      return { mx: 0, my: 0, action };
    }
    return { mx: dx / d, my: dy / d, action: null, arrived: false };
  }

  function step() {
    const move = input.move();
    const mouse = input.mouse();
    const shots = input.takeShots();
    if (shots.shakeToggle) {
      const on = renderer.toggleShake();
      announce(on ? 'Screen shake on.' : 'Screen shake off.');
    }
    const p = world.state.player;
    const camX = Math.max(-420, Math.min(420, p.x));
    const camY = Math.max(-320, Math.min(320, p.y));
    const aimX = camX - VIEW_WIDTH / 2 + mouse.x * (VIEW_WIDTH / canvas.clientWidth);
    const aimY = camY - VIEW_HEIGHT / 2 + mouse.y * (VIEW_HEIGHT / canvas.clientHeight);
    const hasMouse = mouse.seen && (mouse.x !== 0 || mouse.y !== 0);
    let mx = move.x;
    let my = move.y;
    let swing = shots.swing;
    let gather = shots.gather;
    const tap = tapControl();
    if (tap && (mx === 0 && my === 0)) { mx = tap.mx; my = tap.my; }
    if (tap && tap.action === 'swing') { swing = true; }
    if (tap && tap.action === 'gather') { gather = true; }
    const ctl = {
      mx, my,
      sprint: move.sprint,
      swing,
      aimX: hasMouse ? aimX : p.x + p.faceX * 60,
      aimY: hasMouse ? aimY : p.y + p.faceY * 60,
      gather,
      build: shots.build,
      eat: shots.eat,
      eatMeal: shots.eatMeal,
      cook: shots.cook,
    };
    handleEvents(world.step(STEP, ctl));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dtReal = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dtReal;
    handleActions();
    // During hit-stop the simulation holds still; the renderer still draws,
    // so the frozen pose reads and shake keeps decaying in real time.
    if (screen === SCREEN_PLAY && now < hitStopUntil) accumulator = 0;
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) { accumulator = 0; break; }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, dtReal);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && (screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    if (event.code === 'KeyC' && screen === SCREEN_WIN) {
      world.state.won = false;
      screen = SCREEN_PLAY;
      announce('You keep wandering the isle.');
    }
  });

  announce('Ember Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

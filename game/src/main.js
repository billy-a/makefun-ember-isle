// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, paused, game over and win.
//
// ?seed=N fixes the island. ?shot=day|dusk|night|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BANISH, EVENT_CHOP, EVENT_COOK, EVENT_CRAFT, EVENT_DAY, EVENT_DENIED, EVENT_EAT, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_SLEEP, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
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
  // ?debug=1 only: expose the world for automated play-testing. It changes nothing about the game.
  if (params.get('debug') === '1') {
    window.__ember = {
      world,
      get screen() { return screen; },
    };
  }
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Survive three days on Ember Isle.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`The isle claims you. Score ${world.state.score}. Best ${best}.`);
  }

  function winGame() {
    screen = SCREEN_WIN;
    audio.win();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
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

  function step() {
    const move = input.move();
    const mouse = input.mouse();
    const shots = input.takeShots();
    // The mouse aims in world coordinates: the camera centres on the player.
    const camX = Math.max(-420, Math.min(420, world.state.player.x));
    const camY = Math.max(-320, Math.min(320, world.state.player.y));
    const aimX = camX - 640 + mouse.x;
    const aimY = camY - 400 + mouse.y;
    const hasMouse = mouse.x !== 0 || mouse.y !== 0;
    const ctl = {
      mx: move.x,
      my: move.y,
      sprint: move.sprint,
      swing: shots.swing,
      aimX: hasMouse ? aimX : world.state.player.x + world.state.player.faceX * 60,
      aimY: hasMouse ? aimY : world.state.player.y + world.state.player.faceY * 60,
      gather: shots.gather,
      build: shots.build,
      eat: shots.eat,
      eatMeal: shots.eatMeal,
      cook: shots.cook,
    };
    handleEvents(world.step(STEP, ctl));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, true);
      accumulator = 0;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) {
          accumulator = 0;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wisps hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // R restarts from the end screens; C carries on after the win.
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

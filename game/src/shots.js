// The screenshot scenes behind ?shot=day|dusk|night|dawn. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (walk to the nearest thing worth gathering, chop or pick
// it, build a campfire and a shelter when the pockets allow, stand by the
// fire and swing at wisps once it is dark), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { DAY_END, DAWN_END, DUSK_END, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** The autopilot's control for one fixed step, from the world as it stands.
 *  `sleepOk` lets the pilot sleep in a shelter; the day, dusk and night
 *  scenes keep it awake so the night is actually shown. */
function autopilot(world, sleepOk) {
  const s = world.state;
  const p = s.player;
  const ctl = { mx: 0, my: 0, sprint: false, swing: false, aimX: p.x, aimY: p.y, gather: false, build: null, eat: false, cook: false, eatMeal: false };
  if (s.over || s.won) return ctl;
  const night = world.isNight();

  if (p.hunger < 40 && s.inv.berry > 0) ctl.eat = true;
  if (s.inv.berry > 0 && s.inv.meal < 2 && world.nearFire(p.x, p.y, 120)) ctl.cook = true;
  if (!night && s.fires.length === 0 && world.canAfford({ wood: 5, stone: 3 })) ctl.build = 'campfire';
  else if (!night && s.fires.length > 0 && s.shelters.length === 0 && world.canAfford({ wood: 8, frond: 6 })) ctl.build = 'shelter';
  else if (night && p.torch <= 0 && world.canAfford({ wood: 2, frond: 1 })) ctl.build = 'torch';

  let target = null;
  let mode = 'seek';
  if (night) {
    let wisp = null;
    let wd = Infinity;
    for (const w of s.wisps) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d < wd) {
        wd = d;
        wisp = w;
      }
    }
    if (s.fires.length > 0) {
      target = s.fires[0];
      mode = 'stand';
      if (wisp && wd < 90) {
        target = wisp;
        mode = 'attack';
      }
    } else if (wisp) {
      target = { x: p.x + (p.x - wisp.x), y: p.y + (p.y - wisp.y) };
      mode = 'seek';
    } else {
      target = { x: 0, y: 0 };
      mode = 'seek';
    }
  } else {
    const wants = [];
    if (s.inv.wood < 12) for (const t of s.trees) if (t.alive) wants.push({ x: t.x, y: t.y, kind: 'tree', d: Math.hypot(t.x - p.x, t.y - p.y) });
    if (s.inv.stone < 8) for (const r of s.rocks) if (r.alive) wants.push({ x: r.x, y: r.y, kind: 'rock', d: Math.hypot(r.x - p.x, r.y - p.y) });
    if (s.inv.berry < 4) {
      for (const b of s.bushes) {
        if (b.berries <= 0) continue;
        // A bush beside a shelter would sleep the pilot instead of feeding
        // it, so it is left alone unless sleeping is the point.
        if (!sleepOk && s.shelters.some((sh) => Math.hypot(sh.x - b.x, sh.y - b.y) < 110)) continue;
        wants.push({ x: b.x, y: b.y, kind: 'bush', d: Math.hypot(b.x - p.x, b.y - p.y) });
      }
    }
    for (const d of s.drift) if (!d.taken) wants.push({ x: d.x, y: d.y, kind: 'drift', d: Math.hypot(d.x - p.x, d.y - p.y) });
    wants.sort((a, b) => a.d - b.d);
    target = wants[0] || { x: 0, y: 0, kind: 'idle' };
    mode = target.kind === 'bush' ? 'gather' : target.kind === 'drift' || target.kind === 'idle' ? 'seek' : 'attack';
  }
  if (!target) return ctl;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const reach = mode === 'attack' ? 52 : mode === 'gather' ? 56 : mode === 'stand' ? 70 : 24;
  if (d > reach) {
    ctl.mx = dx / d;
    ctl.my = dy / d;
    ctl.sprint = d > 260;
  } else if (mode === 'attack') {
    ctl.swing = true;
    ctl.aimX = target.x;
    ctl.aimY = target.y;
  } else if (mode === 'gather') {
    ctl.gather = true;
  }
  if (mode === 'stand' && d <= reach) {
    ctl.mx = 0;
    ctl.my = 0;
  }
  return ctl;
}

/** Step the world with the autopilot for `seconds` of game time. */
function runFor(world, seconds, sleepOk) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    world.step(SAMPLE, autopilot(world, sleepOk));
    if (world.state.over) break;
  }
}

/** Step until the clock reaches `at` (or `maxSeconds` pass). */
function runUntil(world, at, maxSeconds, sleepOk) {
  const steps = Math.round(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.time >= at || world.state.over) break;
    world.step(SAMPLE, autopilot(world, sleepOk));
  }
}

/**
 * Set `world` to the named scene (day, dusk, night or dawn; any other name
 * is day) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'dusk') {
    world.reset(15);
    runFor(world, 55, false);
    runUntil(world, DAY_END + 4, 25, false);
  } else if (name === 'night') {
    world.reset(8);
    runFor(world, 80, false);
    runUntil(world, DUSK_END + 10, 45, false);
    // Let the wisps close in on the firelight before the frame is taken.
    runFor(world, 16, false);
  } else if (name === 'dawn') {
    // Play a full first day, sleep the night away in the shelter, and wake
    // to the second dawn with the camp built.
    world.reset(6);
    runFor(world, 66, true);
    runUntil(world, DUSK_END + 2, 50, true);
    runFor(world, 6, true);
    const s = world.state;
    if (s.day < 2) {
      s.day = 2;
      s.time = DAWN_END + 2;
      s.wisps = [];
    }
  } else {
    world.reset(20);
    runFor(world, 40, false);
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}

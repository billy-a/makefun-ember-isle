// Ember Isle's world: the island, its resources, the castaway, the day-night
// clock, hunger and health, crafting, and the gloom wisps that hunt at night.
// One fixed step advances everything; the renderer only paints the state.
import {
  COSTS,
  COUNTS,
  DAY_LENGTH,
  DAWN_END,
  DAY_END,
  DUSK_END,
  FIRE_LIGHT,
  GRASS_RADIUS,
  PLAYER,
  RESOURCES,
  SAND_RADIUS,
  SCORES,
  SHELTER_HEAL_RADIUS,
  TORCH_LIGHT,
  TORCH_SECONDS,
  VITALS,
  WIN_DAYS,
  WISP,
  WORLD_RADIUS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_CHOP = 1 << 0;
export const EVENT_PICKUP = 1 << 1;
export const EVENT_CRAFT = 1 << 2;
export const EVENT_EAT = 1 << 3;
export const EVENT_HURT = 1 << 4;
export const EVENT_BANISH = 1 << 5;
export const EVENT_DAY = 1 << 6;
export const EVENT_NIGHT = 1 << 7;
export const EVENT_OVER = 1 << 8;
export const EVENT_WIN = 1 << 9;
export const EVENT_DENIED = 1 << 10;
export const EVENT_SLEEP = 1 << 11;
export const EVENT_COOK = 1 << 12;

const TREE_R = 20;
const ROCK_R = 18;
const BUSH_R = 18;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function scatter(random, count, minR, maxR, keepClear) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 60) {
    guard += 1;
    const angle = random.angle();
    const radius = random.range(minR, maxR);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (dist(x, y, 0, 0) < keepClear) continue;
    if (spots.some((s) => dist(s.x, s.y, x, y) < 74)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld(random) {
  const state = {};
  let spawnTimer = WISP.spawnInterval;

  function reset(startTime = 6) {
    state.time = startTime;
    state.day = 1;
    state.over = false;
    state.won = false;
    state.winShown = false;
    state.score = 0;
    state.gathered = 0;
    state.banished = 0;
    state.built = 0;
    state.toast = '';
    state.toastTime = 0;
    state.player = {
      x: 0,
      y: 90,
      faceX: 0,
      faceY: -1,
      hp: VITALS.maxHealth,
      hunger: VITALS.maxHunger,
      swing: 0,
      swingAngle: 0,
      invuln: 0,
      torch: 0,
      moving: false,
      sprinting: false,
    };
    state.inv = { wood: 0, stone: 0, frond: 0, berry: 0, meal: 0 };
    state.trees = scatter(random, COUNTS.trees, 120, GRASS_RADIUS - 60, 170).map((s) => ({
      ...s,
      hits: 0,
      alive: true,
      shake: 0,
      lean: random.range(-0.12, 0.12),
    }));
    state.rocks = scatter(random, COUNTS.rocks, 100, GRASS_RADIUS - 40, 150).map((s) => ({
      ...s,
      hits: 0,
      alive: true,
      shake: 0,
      size: random.range(0.85, 1.25),
    }));
    state.bushes = scatter(random, COUNTS.bushes, 120, GRASS_RADIUS - 60, 150).map((s) => ({
      ...s,
      berries: RESOURCES.bushBerries,
      regrow: 0,
    }));
    state.drift = scatter(random, COUNTS.driftwood, SAND_RADIUS - 60, SAND_RADIUS + 40, 120).map((s) => ({
      ...s,
      taken: false,
      angle: random.angle(),
    }));
    state.flowers = scatter(random, COUNTS.flowers, 60, GRASS_RADIUS - 30, 90).map((s) => ({
      ...s,
      hue: random.pick(['#e86a92', '#f2c14e', '#c9a7eb', '#ff8a5c']),
    }));
    state.tufts = scatter(random, COUNTS.grassTufts, 60, GRASS_RADIUS - 20, 60).map((s) => ({
      ...s,
      angle: random.angle(),
    }));
    state.fires = [];
    state.shelters = [];
    state.wisps = [];
    state.clouds = [];
    for (let i = 0; i < 5; i += 1) {
      state.clouds.push({
        x: random.range(-WORLD_RADIUS, WORLD_RADIUS),
        y: random.range(-WORLD_RADIUS, WORLD_RADIUS),
        speed: random.range(6, 14),
        scale: random.range(90, 190),
      });
    }
    state.fireflies = [];
    for (let i = 0; i < 26; i += 1) {
      state.fireflies.push({
        x: random.range(-400, 400),
        y: random.range(-400, 400),
        phase: random.range(0, Math.PI * 2),
      });
    }
    spawnTimer = WISP.spawnInterval;
  }

  function isNight() {
    return state.time >= DUSK_END;
  }
  function isDusk() {
    return state.time >= DAY_END && state.time < DUSK_END;
  }
  /** 0 at noon, 1 at the dead of night: the renderer's darkness. */
  function darkness() {
    const t = state.time;
    if (t < DAWN_END) return 0.25 - (t / DAWN_END) * 0.25;
    if (t < DAY_END) return 0;
    if (t < DUSK_END) return ((t - DAY_END) / (DUSK_END - DAY_END)) * 0.75;
    return 0.75 + Math.min(0.25, ((t - DUSK_END) / 12) * 0.25);
  }
  function nearFire(x, y, radius) {
    return state.fires.some((f) => dist(f.x, f.y, x, y) < radius);
  }
  function nearShelter(x, y) {
    return state.shelters.some((s) => dist(s.x, s.y, x, y) < SHELTER_HEAL_RADIUS);
  }
  function say(text) {
    state.toast = text;
    state.toastTime = 3;
  }
  function canAfford(cost) {
    return Object.entries(cost).every(([k, v]) => state.inv[k] >= v);
  }
  function pay(cost) {
    for (const [k, v] of Object.entries(cost)) state.inv[k] -= v;
  }
  function costText(cost) {
    return Object.entries(cost)
      .map(([k, v]) => `${v} ${k}`)
      .join(' + ');
  }

  function tryBuild(kind, events) {
    const p = state.player;
    if (kind === 'campfire' || kind === 'shelter') {
      const cost = COSTS[kind];
      if (!canAfford(cost)) {
        say(`Need ${costText(cost)}`);
        return events | EVENT_DENIED;
      }
      const bx = p.x + p.faceX * 52;
      const by = p.y + p.faceY * 52;
      if (dist(bx, by, 0, 0) > GRASS_RADIUS - 30) {
        say('Too close to the water');
        return events | EVENT_DENIED;
      }
      if (state.fires.some((f) => dist(f.x, f.y, bx, by) < 90) || state.shelters.some((s) => dist(s.x, s.y, bx, by) < 110)) {
        say('No room here');
        return events | EVENT_DENIED;
      }
      pay(cost);
      if (kind === 'campfire') state.fires.push({ x: bx, y: by });
      else state.shelters.push({ x: bx, y: by });
      state.built += 1;
      state.score += SCORES.structure;
      say(kind === 'campfire' ? 'Campfire built — warmth and light' : 'Shelter built — rest here at night');
      return events | EVENT_CRAFT;
    }
    if (kind === 'torch') {
      if (p.torch > 0) {
        say('Torch already lit');
        return events | EVENT_DENIED;
      }
      if (!canAfford(COSTS.torch)) {
        say(`Need ${costText(COSTS.torch)}`);
        return events | EVENT_DENIED;
      }
      pay(COSTS.torch);
      p.torch = TORCH_SECONDS;
      say('Torch lit — wisps keep their distance');
      return events | EVENT_CRAFT;
    }
    return events;
  }

  function swingAt(aimX, aimY) {
    const p = state.player;
    if (p.swing > 0) return EVENT_NONE;
    p.swing = PLAYER.swingCooldown;
    const dx = aimX - p.x;
    const dy = aimY - p.y;
    const aim = Math.atan2(dy, dx);
    p.swingAngle = aim;
    p.faceX = Math.cos(aim);
    p.faceY = Math.sin(aim);
    let events = EVENT_NONE;
    let best = null;
    let bestD = Infinity;
    const consider = (x, y, radius, target) => {
      const d = dist(p.x, p.y, x, y);
      if (d > PLAYER.swingReach + radius) return;
      const ang = Math.atan2(y - p.y, x - p.x);
      let diff = Math.abs(ang - aim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.swingArc) return;
      if (d < bestD) {
        bestD = d;
        best = target;
      }
    };
    for (const t of state.trees) if (t.alive) consider(t.x, t.y, TREE_R, { kind: 'tree', ref: t });
    for (const r of state.rocks) if (r.alive) consider(r.x, r.y, ROCK_R, { kind: 'rock', ref: r });
    for (const w of state.wisps) consider(w.x, w.y, WISP.radius, { kind: 'wisp', ref: w });
    if (!best) return events;
    if (best.kind === 'tree') {
      const t = best.ref;
      t.hits += 1;
      t.shake = 0.3;
      state.inv.wood += 1;
      state.gathered += 1;
      state.score += SCORES.gathered;
      events |= EVENT_CHOP;
      if (t.hits >= RESOURCES.treeHits) {
        t.alive = false;
        state.inv.wood += RESOURCES.treeWood - RESOURCES.treeHits;
        state.inv.frond += RESOURCES.treeFronds;
        say(`Palm felled: +${RESOURCES.treeWood} wood, +${RESOURCES.treeFronds} fronds`);
      }
    } else if (best.kind === 'rock') {
      const r = best.ref;
      r.hits += 1;
      r.shake = 0.3;
      state.inv.stone += 1;
      state.gathered += 1;
      state.score += SCORES.gathered;
      events |= EVENT_CHOP;
      if (r.hits >= RESOURCES.rockHits) {
        r.alive = false;
        state.inv.stone += RESOURCES.rockStone - RESOURCES.rockHits;
        say(`Rock broken: +${RESOURCES.rockStone} stone`);
      }
    } else {
      const w = best.ref;
      w.hp -= 34;
      events |= EVENT_CHOP;
      if (w.hp <= 0) {
        state.wisps.splice(state.wisps.indexOf(w), 1);
        state.banished += 1;
        state.score += SCORES.wisp;
        say('Wisp banished!');
        events |= EVENT_BANISH;
      }
    }
    return events;
  }

  function gather() {
    const p = state.player;
    let events = EVENT_NONE;
    let best = null;
    let bestD = Infinity;
    // Berries first: a bush beside a shelter is still a bush to pick, and
    // the shelter only answers when no bush is in reach.
    for (const b of state.bushes) {
      if (b.berries <= 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < PLAYER.gatherReach + BUSH_R && d < bestD) {
        bestD = d;
        best = { kind: 'bush', ref: b };
      }
    }
    if (!best) {
      for (const s of state.shelters) {
        const d = dist(p.x, p.y, s.x, s.y);
        if (d < PLAYER.gatherReach + 40 && d < bestD) {
          bestD = d;
          best = { kind: 'shelter', ref: s };
        }
      }
    }
    if (!best) return events;
    if (best.kind === 'bush') {
      state.inv.berry += best.ref.berries;
      state.gathered += best.ref.berries;
      state.score += SCORES.gathered * best.ref.berries;
      say(`Picked ${best.ref.berries} emberberries`);
      best.ref.berries = 0;
      best.ref.regrow = RESOURCES.bushRegrow;
      return events | EVENT_PICKUP;
    }
    if (isNight() || isDusk()) {
      state.day += 1;
      state.time = DAWN_END;
      state.wisps = [];
      p.hp = Math.min(VITALS.maxHealth, p.hp + 25);
      p.hunger = Math.max(0, p.hunger - 20);
      say(`Slept through the night — day ${state.day}`);
      if (state.day > WIN_DAYS && !state.winShown) {
        state.winShown = true;
        state.won = true;
        return events | EVENT_SLEEP | EVENT_WIN;
      }
      return events | EVENT_SLEEP | EVENT_DAY;
    }
    say('Too early to sleep — rest at night');
    return events | EVENT_DENIED;
  }

  function step(dt, ctl, attract = false) {
    if (attract) {
      // The title screen's living island: the clock and the weather move,
      // but nobody hungers and nothing hunts.
      state.time += dt;
      if (state.time >= DAY_LENGTH) state.time -= DAY_LENGTH;
      for (const c of state.clouds) {
        c.x += c.speed * dt;
        if (c.x > WORLD_RADIUS + 220) c.x = -WORLD_RADIUS - 220;
      }
      return EVENT_NONE;
    }
    if (state.over || state.won) return EVENT_NONE;
    let events = EVENT_NONE;
    const p = state.player;
    const wasNight = isNight();

    // Clock.
    state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.score += SCORES.day;
      say(`Day ${state.day} — the island wakes`);
      events |= EVENT_DAY;
      if (state.day > WIN_DAYS && !state.winShown) {
        state.winShown = true;
        state.won = true;
        return events | EVENT_WIN;
      }
    }
    if (!wasNight && isNight()) {
      say('Night falls — the wisps are coming');
      events |= EVENT_NIGHT;
    }
    if (state.toastTime > 0) state.toastTime -= dt;

    // Movement.
    const len = Math.hypot(ctl.mx, ctl.my);
    p.moving = len > 0.1;
    if (p.moving) {
      const speed = ctl.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
      const nx = p.x + (ctl.mx / Math.max(1, len)) * speed * dt;
      const ny = p.y + (ctl.my / Math.max(1, len)) * speed * dt;
      p.faceX = ctl.mx / Math.max(1, len);
      p.faceY = ctl.my / Math.max(1, len);
      p.sprinting = !!ctl.sprint;
      p.x = nx;
      p.y = ny;
      const d0 = dist(p.x, p.y, 0, 0);
      if (d0 > WORLD_RADIUS - 34) {
        p.x *= (WORLD_RADIUS - 34) / d0;
        p.y *= (WORLD_RADIUS - 34) / d0;
      }
      for (const t of state.trees) {
        if (!t.alive) continue;
        const d = dist(p.x, p.y, t.x, t.y);
        if (d < TREE_R + PLAYER.radius - 4 && d > 0.01) {
          p.x = t.x + ((p.x - t.x) / d) * (TREE_R + PLAYER.radius - 4);
          p.y = t.y + ((p.y - t.y) / d) * (TREE_R + PLAYER.radius - 4);
        }
      }
      for (const r of state.rocks) {
        if (!r.alive) continue;
        const d = dist(p.x, p.y, r.x, r.y);
        if (d < ROCK_R + PLAYER.radius - 4 && d > 0.01) {
          p.x = r.x + ((p.x - r.x) / d) * (ROCK_R + PLAYER.radius - 4);
          p.y = r.y + ((p.y - r.y) / d) * (ROCK_R + PLAYER.radius - 4);
        }
      }
    } else {
      p.sprinting = false;
    }

    // Driftwood is picked up by walking over it.
    for (const d of state.drift) {
      if (!d.taken && dist(p.x, p.y, d.x, d.y) < 30) {
        d.taken = true;
        state.inv.wood += RESOURCES.driftWood;
        state.gathered += RESOURCES.driftWood;
        state.score += SCORES.gathered * RESOURCES.driftWood;
        say(`Driftwood: +${RESOURCES.driftWood} wood`);
        events |= EVENT_PICKUP;
      }
    }

    // Actions.
    if (p.swing > 0) p.swing -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.torch > 0) p.torch -= dt;
    if (ctl.swing) events |= swingAt(ctl.aimX, ctl.aimY);
    if (ctl.gather) events |= gather();
    if (ctl.build) events |= tryBuild(ctl.build, events);
    if (ctl.eat) {
      if (state.inv.berry > 0) {
        state.inv.berry -= 1;
        p.hunger = Math.min(VITALS.maxHunger, p.hunger + VITALS.berryFood);
        say('Ate an emberberry');
        events |= EVENT_EAT;
      } else {
        say('No berries — pick some from a bush');
        events |= EVENT_DENIED;
      }
    }
    if (ctl.cook) {
      if (!nearFire(p.x, p.y, 120)) {
        say('Cook at a campfire');
        events |= EVENT_DENIED;
      } else if (state.inv.berry <= 0) {
        say('No berries to cook');
        events |= EVENT_DENIED;
      } else {
        state.inv.berry -= 1;
        state.inv.meal += 1;
        say('Cooked an ember meal');
        events |= EVENT_COOK;
      }
    }
    if (ctl.eatMeal) {
      if (state.inv.meal > 0) {
        state.inv.meal -= 1;
        p.hunger = Math.min(VITALS.maxHunger, p.hunger + VITALS.mealFood);
        p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.mealHeal);
        say('Ate an ember meal — filling');
        events |= EVENT_EAT;
      } else {
        say('No meals — cook berries at a campfire');
        events |= EVENT_DENIED;
      }
    }

    // Bushes regrow.
    for (const b of state.bushes) {
      if (b.berries === 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = RESOURCES.bushBerries;
      }
    }
    for (const t of state.trees) if (t.shake > 0) t.shake -= dt;
    for (const r of state.rocks) if (r.shake > 0) r.shake -= dt;

    // Hunger, health.
    const drain = (isNight() ? VITALS.nightHunger : VITALS.hungerPerSecond) + (p.sprinting ? PLAYER.sprintHunger / 60 : 0);
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) {
      p.hp -= VITALS.starveDamage * dt;
    } else if (p.hunger > 50) {
      if (nearFire(p.x, p.y, FIRE_LIGHT)) p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.healNearFire * dt);
      else if (nearShelter(p.x, p.y)) p.hp = Math.min(VITALS.maxHealth, p.hp + VITALS.healNearShelter * dt);
    }
    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      return events | EVENT_OVER;
    }

    // Wisps: spawn at night, hunt, fear fire, burn in firelight.
    if (isNight() && state.day >= WISP.firstNightAt) {
      spawnTimer -= dt;
      if (spawnTimer <= 0 && state.wisps.length < WISP.maxNight) {
        spawnTimer = WISP.spawnInterval;
        const angle = random.angle();
        const r = WORLD_RADIUS - 130;
        state.wisps.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r, hp: 50, cool: 0 });
      }
    } else if (!isNight()) {
      if (state.wisps.length > 0) {
        state.wisps = [];
        state.score += 10;
      }
      spawnTimer = WISP.spawnInterval;
    }
    for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
      const w = state.wisps[i];
      if (w.cool > 0) w.cool -= dt;
      const d = dist(w.x, w.y, p.x, p.y);
      const fireNear = nearFire(w.x, w.y, FIRE_LIGHT);
      const torchNear = p.torch > 0 && d < TORCH_LIGHT;
      if (fireNear) {
        w.hp -= 26 * dt;
        if (w.hp <= 0) {
          state.wisps.splice(i, 1);
          state.banished += 1;
          state.score += SCORES.wisp;
          say('A wisp burned away in the firelight');
          events |= EVENT_BANISH;
          continue;
        }
      }
      let vx = (p.x - w.x) / (d || 1);
      let vy = (p.y - w.y) / (d || 1);
      if (fireNear) {
        const f = state.fires[0];
        const fd = dist(w.x, w.y, f.x, f.y) || 1;
        vx = (w.x - f.x) / fd;
        vy = (w.y - f.y) / fd;
      } else if (torchNear) {
        vx = (w.x - p.x) / (d || 1);
        vy = (w.y - p.y) / (d || 1);
      }
      const speed = fireNear || torchNear ? WISP.speed * 1.25 : WISP.speed;
      w.x += vx * speed * dt;
      w.y += vy * speed * dt;
      if (d < WISP.radius + PLAYER.radius && w.cool <= 0 && p.invuln <= 0) {
        p.hp -= WISP.touchDamage;
        p.invuln = WISP.touchCooldown;
        w.cool = WISP.touchCooldown;
        const kb = 160;
        p.x += ((p.x - w.x) / (d || 1)) * kb * dt * 8;
        p.y += ((p.y - w.y) / (d || 1)) * kb * dt * 8;
        say('A wisp struck you!');
        events |= EVENT_HURT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          return events | EVENT_OVER;
        }
      }
    }

    // Clouds drift; fireflies wander after dark.
    for (const c of state.clouds) {
      c.x += c.speed * dt;
      if (c.x > WORLD_RADIUS + 220) c.x = -WORLD_RADIUS - 220;
    }
    for (const f of state.fireflies) {
      f.phase += dt;
      f.x += Math.sin(f.phase * 0.7) * 12 * dt;
      f.y += Math.cos(f.phase * 0.9) * 12 * dt;
    }
    return events;
  }

  function nearestHint() {
    const p = state.player;
    let best = null;
    let bestD = Infinity;
    const consider = (d, label) => {
      if (d < bestD) {
        bestD = d;
        best = label;
      }
    };
    for (const t of state.trees) if (t.alive) consider(dist(p.x, p.y, t.x, t.y), 'Click to chop this palm');
    for (const r of state.rocks) if (r.alive) consider(dist(p.x, p.y, r.x, r.y), 'Click to mine this rock');
    for (const b of state.bushes) if (b.berries > 0) consider(dist(p.x, p.y, b.x, b.y), 'Press E to pick emberberries');
    for (const s of state.shelters) consider(dist(p.x, p.y, s.x, s.y), isNight() ? 'Press E to sleep until dawn' : 'Shelter — rest here at night');
    if (bestD < PLAYER.gatherReach + 40) return best;
    return '';
  }

  reset();
  return {
    state,
    reset,
    step,
    isNight,
    isDusk,
    darkness,
    nearFire,
    nearShelter,
    canAfford,
    costText,
    nearestHint,
  };
}

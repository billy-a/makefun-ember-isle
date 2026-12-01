// Every pixel of Ember Isle: water, island, palms, rocks, bushes, the
// castaway, wisps, firelight and night, plus the HUD and the title, pause,
// game-over and win screens. Canvas 2D only, no images.
//
// Draw order matters: ground, then everything standing on the island
// sorted by base y (so the player walks behind a shelter roof when north
// of it and in front of the campfire when south of it), then the
// darkness, then the wisps and the fire glow (only the glow sits above
// the darkness, so a fireplace still reads at night without covering
// the player), then the HUD.
//
// Camera: exponential smoothing (1 - exp(-rate*dt), never a fixed per-frame
// lerp), a deadzone the player can wander in, and look-ahead in the
// direction of travel. Shake is trauma^2 on a visual-only offset, decaying
// in real time so it keeps settling during hit-stop.
import {
  CAMERA, COSTS, DAY_LENGTH, DAWN_END, DAY_END, DUSK_END, FIRE_LIGHT,
  GRASS_RADIUS, MAX_PARTICLES, PLAYER, SAND_RADIUS, TORCH_LIGHT,
  VIEW_HEIGHT, VIEW_WIDTH, VITALS, WIN_DAYS, WORLD_RADIUS,
} from './config.js';
import {
  EVENT_BANISH, EVENT_CHOP, EVENT_COOK, EVENT_CRAFT, EVENT_EAT,
  EVENT_HURT, EVENT_PICKUP,
} from './world.js';
import { FEEL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const WATER_DEEP = '#16607e';
const WATER_SHALLOW = '#2f8fae';
const SAND = '#e6cf96';
const GRASS = '#69a84b';
const GRASS_DARK = '#5a9440';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Small drawn icons, so the HUD never depends on an emoji font.
function drawHeart(c, x, y, s) {
  c.fillStyle = '#e5484d';
  c.beginPath();
  c.moveTo(x, y + s * 0.35);
  c.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.45, y - s, x, y - s * 0.35);
  c.bezierCurveTo(x + s * 0.45, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  c.fill();
}
function drawDrumstick(c, x, y, s) {
  c.fillStyle = '#e8a33d';
  c.beginPath();
  c.arc(x, y, s * 0.55, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f6e3c1';
  c.beginPath();
  c.arc(x + s * 0.55, y + s * 0.5, s * 0.22, 0, Math.PI * 2);
  c.arc(x + s * 0.75, y + s * 0.3, s * 0.22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#f6e3c1';
  c.lineWidth = s * 0.25;
  c.beginPath();
  c.moveTo(x + s * 0.4, y + s * 0.35);
  c.lineTo(x + s * 0.8, y + s * 0.7);
  c.stroke();
}
function drawItemIcon(c, kind, x, y) {
  if (kind === 'wood') {
    c.fillStyle = '#8a5a33';
    c.fillRect(x - 9, y - 6, 18, 12);
    c.fillStyle = '#c89a6b';
    c.beginPath(); c.arc(x + 9, y, 6, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#8a5a33'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x + 9, y, 3, 0, Math.PI * 2); c.stroke();
  } else if (kind === 'stone') {
    c.fillStyle = '#8d8d94';
    c.beginPath(); c.ellipse(x, y, 10, 8, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#b9b9c0';
    c.beginPath(); c.ellipse(x - 2, y - 2, 5, 3.5, -0.3, 0, Math.PI * 2); c.fill();
  } else if (kind === 'frond') {
    c.strokeStyle = '#3f8f3a'; c.lineWidth = 3;
    for (let i = -1; i <= 1; i += 1) {
      c.beginPath();
      c.moveTo(x, y + 8);
      c.quadraticCurveTo(x + i * 8, y, x + i * 11, y - 9);
      c.stroke();
    }
  } else if (kind === 'berry') {
    c.fillStyle = '#5a6fd6';
    c.beginPath();
    c.arc(x - 5, y + 2, 5, 0, Math.PI * 2);
    c.arc(x + 5, y + 2, 5, 0, Math.PI * 2);
    c.arc(x, y - 5, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff5a5a';
    c.beginPath(); c.arc(x - 5, y + 2, 2, 0, Math.PI * 2); c.fill();
  } else if (kind === 'meal') {
    c.fillStyle = '#e8a33d';
    c.beginPath(); c.ellipse(x, y + 2, 10, 6, 0, 0, Math.PI); c.fill();
    c.fillRect(x - 10, y - 4, 20, 6);
    c.fillStyle = '#ff5a5a';
    c.beginPath(); c.arc(x - 4, y - 3, 2.5, 0, Math.PI * 2); c.arc(x + 4, y - 3, 2.5, 0, Math.PI * 2); c.fill();
  } else { // torch
    c.strokeStyle = '#8a5a33'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x - 4, y + 8); c.lineTo(x + 4, y - 2); c.stroke();
    c.fillStyle = '#ff7a1a';
    c.beginPath(); c.arc(x + 5, y - 6, 6, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffd23c';
    c.beginPath(); c.arc(x + 5, y - 6, 3, 0, Math.PI * 2); c.fill();
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7); ctx.fill();
  ctx.fillStyle = '#243020';
  roundRect(ctx, x, y, w, h, 5); ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) { roundRect(ctx, x, y, Math.max(8, w * Math.min(1, frac)), h, 5); ctx.fill(); }
  if (icon === 'heart') drawHeart(ctx, x - 16, y + h / 2 + 2, 11);
  else drawDrumstick(ctx, x - 16, y + h / 2, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w - 6, y + h / 2 + 1);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  let time = 0;
  let trauma = 0;
  let shakeT = 0;
  let shakeOn = true;
  try { shakeOn = window.localStorage.getItem('ember-shake') !== 'off'; } catch { shakeOn = true; }
  // Particle pool: fixed array, capped, reused — no per-frame allocation.
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#fff', size: 3, alive: false });
  }
  let particleCursor = 0;
  // Smooth camera state: centre, plus eased look-ahead.
  const camState = { x: 0, y: 90, lookX: 0, lookY: 0 };

  function toggleShake() {
    shakeOn = !shakeOn;
    try { window.localStorage.setItem('ember-shake', shakeOn ? 'on' : 'off'); } catch { /* lasts this visit */ }
    return shakeOn;
  }

  function burst(tier, colors, count, at) {
    if (!at) return;
    for (let i = 0; i < count; i += 1) {
      const p = particles[particleCursor];
      particleCursor = (particleCursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 120;
      p.x = at.x; p.y = at.y;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 30;
      p.life = 0.45 + Math.random() * 0.25; p.maxLife = 0.7;
      p.color = colors[i % colors.length];
      p.size = 2.5 + Math.random() * 3;
      p.alive = true;
    }
    trauma = Math.min(1, trauma + tier);
  }

  // One feedback bundle per event, from the tier table in config.js.
  function feedback(events, lastHit) {
    if (events & EVENT_BANISH) burst(FEEL.banish.trauma, ['#b388ff', '#d9c2ff', '#7a5fd0'], FEEL.banish.particles, lastHit);
    else if (events & EVENT_HURT) burst(FEEL.hurt.trauma, ['#e5484d', '#ff8a5c', '#ffd23c'], FEEL.hurt.particles, lastHit);
    else if (events & EVENT_CHOP) burst(FEEL.chop.trauma, ['#3f8f3a', '#8a5a33', '#c9a7eb'], FEEL.chop.particles, lastHit);
    else if (events & (EVENT_CRAFT | EVENT_COOK)) burst(FEEL.craft.trauma, ['#ffd23c', '#ff7a1a'], FEEL.craft.particles, lastHit);
    else if (events & EVENT_PICKUP) burst(FEEL.pickup.trauma, ['#ff5a5a', '#f2c14e'], FEEL.pickup.particles, lastHit);
    else if (events & EVENT_EAT) burst(FEEL.eat.trauma, ['#f2c14e'], FEEL.eat.particles, lastHit);
  }

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT);
    canvas.width = VIEW_WIDTH;
    canvas.height = VIEW_HEIGHT;
    canvas.style.width = `${Math.floor(VIEW_WIDTH * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW_HEIGHT * scale)}px`;
    light.width = VIEW_WIDTH;
    light.height = VIEW_HEIGHT;
  }
  resize();
  window.addEventListener('resize', resize);

  // Smooth follow with deadzone + look-ahead, clamped to the island.
  // dt is real time, so the camera keeps settling during hit-stop.
  function camera(state, dt) {
    const p = state.player;
    const tx = p.x + p.faceX * CAMERA.lookAhead * (p.moving ? 1 : 0.4);
    const ty = p.y + p.faceY * CAMERA.lookAhead * (p.moving ? 1 : 0.4);
    const k = 1 - Math.exp(-CAMERA.smoothRate * Math.max(dt, 0.001));
    const dx = tx - camState.x;
    const dy = ty - camState.y;
    const d = Math.hypot(dx, dy);
    if (d > CAMERA.deadzone) {
      const pull = (d - CAMERA.deadzone) / d;
      camState.x += dx * pull * k;
      camState.y += dy * pull * k;
    }
    camState.x = Math.max(-420, Math.min(420, camState.x));
    camState.y = Math.max(-320, Math.min(320, camState.y));
    trauma = Math.max(0, trauma - 1.2 * dt);
    const shake = trauma * trauma * (shakeOn ? 1 : 0);
    shakeT += dt;
    return {
      x: camState.x + CAMERA.maxShakeX * shake * Math.sin(shakeT * 51),
      y: camState.y + CAMERA.maxShakeY * shake * Math.sin(shakeT * 69),
    };
  }

  const sx = (cam, x) => x - cam.x + VIEW_WIDTH / 2;
  const sy = (cam, y) => y - cam.y + VIEW_HEIGHT / 2;

  function drawWater(cam) {
    ctx.fillStyle = WATER_DEEP;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const grad = ctx.createRadialGradient(
      VIEW_WIDTH / 2 - cam.x, VIEW_HEIGHT / 2 - cam.y, SAND_RADIUS * 0.4,
      VIEW_WIDTH / 2 - cam.x, VIEW_HEIGHT / 2 - cam.y, WORLD_RADIUS + 260,
    );
    grad.addColorStop(0, WATER_SHALLOW);
    grad.addColorStop(0.75, WATER_DEEP);
    grad.addColorStop(1, '#0f4a63');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const a = (i / 26) * Math.PI * 2 + time * 0.05;
      const r = WORLD_RADIUS + 40 + ((i * 37) % 160);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r - cam.x + VIEW_WIDTH / 2, Math.sin(a) * r - cam.y + VIEW_HEIGHT / 2, 26 + (i % 3) * 9, a, a + 1.1);
      ctx.stroke();
    }
  }

  function drawIsland(cam, state) {
    const cx = VIEW_WIDTH / 2 - cam.x;
    const cy = VIEW_HEIGHT / 2 - cam.y;
    ctx.fillStyle = SAND;
    ctx.beginPath(); ctx.arc(cx, cy, SAND_RADIUS, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GRASS;
    ctx.beginPath(); ctx.arc(cx, cy, GRASS_RADIUS, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = GRASS_DARK;
    for (let i = 0; i < 60; i += 1) {
      const a = i * 2.39996;
      const r = (i * 97) % GRASS_RADIUS;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 26 + (i % 4) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of state.tufts) {
      const x = sx(cam, t.x);
      const y = sy(cam, t.y);
      ctx.strokeStyle = '#4c8438'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(t.angle) * 7, y - 9);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 4 + Math.cos(t.angle + 1) * 6, y - 8);
      ctx.stroke();
    }
    for (const f of state.flowers) {
      const x = sx(cam, f.x);
      const y = sy(cam, f.y);
      ctx.fillStyle = f.hue;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // Clouds drift over the island, drawn as a small cluster of puffs.
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (const c of state.clouds) {
      const x = sx(cam, c.x);
      const y = sy(cam, c.y);
      ctx.beginPath();
      ctx.arc(x - c.scale * 0.45, y + 6, c.scale * 0.32, 0, Math.PI * 2);
      ctx.arc(x, y - 6, c.scale * 0.42, 0, Math.PI * 2);
      ctx.arc(x + c.scale * 0.45, y + 6, c.scale * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPalm(x, y, lean, shake, alive) {
    if (!alive) {
      ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 26, y + 8); ctx.stroke();
      ctx.fillStyle = '#3f8f3a';
      ctx.beginPath(); ctx.arc(x + 34, y + 10, 12, 0, Math.PI * 2); ctx.fill();
      return;
    }
    const sway = Math.sin(time * 1.1 + x * 0.01) * 0.03 + lean;
    const shx = shake > 0 ? Math.sin(time * 40) * shake * 14 : 0;
    const topX = x + Math.sin(sway) * 34 + shx;
    const topY = y - 52;
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.sin(sway) * 16, y - 26, topX, topY);
    ctx.stroke();
    ctx.fillStyle = '#3f8f3a';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + sway;
      ctx.beginPath();
      ctx.ellipse(topX + Math.cos(a) * 20, topY + Math.sin(a) * 8 + 4, 24, 8, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4a1f';
    ctx.beginPath();
    ctx.arc(topX - 6, topY + 6, 4, 0, Math.PI * 2);
    ctx.arc(topX + 6, topY + 6, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rocks show their damage: a jagged crack after the 1st hit, a second
  // crack plus a chipped edge after the 2nd, and they break on the 3rd.
  function drawRock(x, y, size, shake, hits) {
    const shx = shake > 0 ? Math.sin(time * 38) * shake * 8 : 0;
    ctx.fillStyle = '#7e7e88';
    ctx.beginPath(); ctx.ellipse(x + shx, y, 22 * size, 16 * size, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9a9aa4';
    ctx.beginPath(); ctx.ellipse(x + shx - 5, y - 5, 12 * size, 8 * size, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5f5f68';
    ctx.beginPath(); ctx.ellipse(x + shx + 6, y + 5, 8 * size, 5 * size, 0.4, 0, Math.PI * 2); ctx.fill();
    if (hits > 0) {
      ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + shx - 4 * size, y - 12 * size);
      ctx.lineTo(x + shx + 2 * size, y - 4 * size);
      ctx.lineTo(x + shx - 2 * size, y + 4 * size);
      ctx.lineTo(x + shx + 4 * size, y + 11 * size);
      ctx.stroke();
    }
    if (hits > 1) {
      ctx.strokeStyle = '#3a3a42'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + shx + 10 * size, y - 8 * size);
      ctx.lineTo(x + shx + 4 * size, y - 1 * size);
      ctx.lineTo(x + shx + 9 * size, y + 7 * size);
      ctx.stroke();
      ctx.fillStyle = '#3a3a42';
      ctx.beginPath();
      ctx.ellipse(x + shx + 17 * size, y - 2 * size, 4 * size, 3 * size, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(x, y, berries) {
    ctx.fillStyle = '#2f7d33';
    ctx.beginPath();
    ctx.arc(x - 10, y, 13, 0, Math.PI * 2);
    ctx.arc(x + 10, y, 13, 0, Math.PI * 2);
    ctx.arc(x, y - 9, 14, 0, Math.PI * 2);
    ctx.fill();
    if (berries > 0) {
      ctx.fillStyle = '#ff5a5a';
      for (let i = 0; i < berries; i += 1) {
        ctx.beginPath();
        ctx.arc(x - 8 + i * 8, y - 6 + (i % 2) * 7, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawDrift(x, y, angle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#a9805a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.strokeStyle = '#c9a67c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(4, 3); ctx.stroke();
    ctx.restore();
  }

  // The normal shelter: a plain tan tent with a dark doorway, no fronds.
  function drawShelter(x, y) {
    ctx.fillStyle = '#a9804e';
    ctx.beginPath();
    ctx.moveTo(x - 42, y + 14);
    ctx.lineTo(x, y - 34);
    ctx.lineTo(x + 42, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5a30';
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 14);
    ctx.lineTo(x, y - 12);
    ctx.lineTo(x + 14, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5f4526';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 42, y + 14);
    ctx.lineTo(x + 42, y + 14);
    ctx.stroke();
  }

  // The fireplace: stone ring, crossed logs, glowing embers, a tall
  // flickering flame. The body is depth-sorted with everything else, so
  // the player walks in front of or behind it like any other object;
  // only the warm halo is drawn after the darkness, so the fireplace
  // still reads at night through foliage.
  function drawFireHalo(x, y) {
    const halo = ctx.createRadialGradient(x, y - 6, 4, x, y - 6, 64);
    halo.addColorStop(0, 'rgba(255,150,40,0.5)');
    halo.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y - 6, 64, 0, Math.PI * 2); ctx.fill();
  }

  function drawFireBody(x, y) {
    const flick = Math.sin(time * 11 + x) * 2 + Math.sin(time * 23) * 1.5;
    ctx.fillStyle = '#8d8d96';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 26, y + 6 + Math.sin(a) * 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6e4525';
    ctx.beginPath(); ctx.ellipse(x, y + 6, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 4); ctx.lineTo(x + 18, y + 8);
    ctx.moveTo(x + 18, y + 4); ctx.lineTo(x - 18, y + 8);
    ctx.stroke();
    ctx.fillStyle = '#ff5a1a';
    ctx.beginPath();
    ctx.arc(x - 8, y + 2, 3, 0, Math.PI * 2);
    ctx.arc(x + 7, y + 3, 3, 0, Math.PI * 2);
    ctx.arc(x, y + 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Tall flame: outer orange, mid yellow, inner bright core, all flickering.
    const h = 34 + flick * 2;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(x - 15, y + 2);
    ctx.quadraticCurveTo(x - 12 + flick, y - h * 0.6, x + flick * 0.5, y - h);
    ctx.quadraticCurveTo(x + 12 - flick, y - h * 0.6, x + 15, y + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffc21a';
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 2);
    ctx.quadraticCurveTo(x - 7 + flick, y - h * 0.45, x + flick * 0.5, y - h * 0.7);
    ctx.quadraticCurveTo(x + 7 - flick, y - h * 0.45, x + 9, y + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 2);
    ctx.quadraticCurveTo(x - 3, y - h * 0.3, x, y - h * 0.45);
    ctx.quadraticCurveTo(x + 3, y - h * 0.3, x + 4, y + 2);
    ctx.closePath(); ctx.fill();
  }

  function drawPlayer(cam, state) {
    const p = state.player;
    const x = sx(cam, p.x);
    const y = sy(cam, p.y);
    const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Torch glow in hand.
    if (p.torch > 0) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, TORCH_LIGHT * 0.6);
      g.addColorStop(0, 'rgba(255,180,60,0.35)');
      g.addColorStop(1, 'rgba(255,180,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, TORCH_LIGHT * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    // Hatchet swing arc.
    if (p.swing > 0) {
      const prog = 1 - p.swing / PLAYER.swingCooldown;
      const a0 = p.swingAngle - 1.1 + prog * 2.2;
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 42, a0 - 0.5, a0 + 0.5); ctx.stroke();
      const hx = x + Math.cos(a0) * 40;
      const hy = y + Math.sin(a0) * 40;
      ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(hx, hy); ctx.stroke();
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath(); ctx.arc(hx, hy, 6, 0, Math.PI * 2); ctx.fill();
    }
    // Body: shirt, head, straw hat, facing direction.
    ctx.fillStyle = p.invuln > 0 && Math.floor(time * 12) % 2 === 0 ? 'rgba(214,90,90,0.9)' : '#d65a4a';
    ctx.beginPath(); ctx.arc(x, y + 4 + bob, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(x + p.faceX * 2, y - 12 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath(); ctx.ellipse(x, y - 16 + bob, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a94e';
    ctx.beginPath(); ctx.arc(x, y - 17 + bob, 7, Math.PI, 0); ctx.fill();
    // Torch flame in hand.
    if (p.torch > 0) {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.arc(x + p.faceX * 16, y + p.faceY * 16 - 4, 5 + Math.sin(time * 14) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWisp(cam, w) {
    const x = sx(cam, w.x);
    const y = sy(cam, w.y);
    const pulse = 1 + Math.sin(time * 5 + w.x * 0.01) * 0.12;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 34 * pulse);
    g.addColorStop(0, 'rgba(179,136,255,0.55)');
    g.addColorStop(1, 'rgba(179,136,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 34 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6fd0';
    ctx.beginPath();
    ctx.moveTo(x, y - 16 * pulse);
    ctx.quadraticCurveTo(x + 14 * pulse, y - 4, x + 8, y + 12);
    ctx.quadraticCurveTo(x, y + 18, x - 8, y + 12);
    ctx.quadraticCurveTo(x - 14 * pulse, y - 4, x, y - 16 * pulse);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x - 5, y - 4, 2.5, 0, Math.PI * 2); ctx.arc(x + 5, y - 4, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1c50';
    ctx.beginPath(); ctx.arc(x - 5, y - 4, 1.2, 0, Math.PI * 2); ctx.arc(x + 5, y - 4, 1.2, 0, Math.PI * 2); ctx.fill();
  }

  function drawParticles(cam) {
    for (const p of particles) {
      if (!p.alive) continue;
      p.life -= 1 / 60;
      if (p.life <= 0) { p.alive = false; continue; }
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      p.vy += 60 / 60;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(sx(cam, p.x), sy(cam, p.y), p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDarkness(cam, state, world) {
    const dark = world.darkness();
    if (dark <= 0) return;
    lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lctx.fillStyle = `rgba(8, 12, 34, ${dark})`;
    lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const g = lctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.fill();
    };
    for (const f of state.fires) hole(sx(cam, f.x), sy(cam, f.y), FIRE_LIGHT, 0.95);
    const p = state.player;
    if (p.torch > 0) hole(sx(cam, p.x), sy(cam, p.y), TORCH_LIGHT, 0.8);
    hole(sx(cam, p.x), sy(cam, p.y), 70, 0.45);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
    // Fireflies blink after dark.
    if (dark > 0.4) {
      for (const f of state.fireflies) {
        const a = 0.4 + 0.4 * Math.sin(f.phase * 2);
        ctx.fillStyle = `rgba(255, 240, 140, ${a})`;
        ctx.beginPath(); ctx.arc(sx(cam, f.x), sy(cam, f.y), 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawHUD(world, screen, best) {
    const s = world.state;
    const p = s.player;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    // Top-left: health, hunger, day dial, score, seed.
    bar(ctx, 56, 22, 220, 16, p.hp / VITALS.maxHealth, p.hp < 30 ? '#e5484d' : '#5cb85c', `${Math.ceil(p.hp)}`, 'heart');
    bar(ctx, 56, 48, 220, 16, p.hunger / VITALS.maxHunger, p.hunger < 15 ? '#e5484d' : p.hunger < 30 ? '#f2a33c' : '#f2c14e', `${Math.ceil(p.hunger)}`, 'food');
    // Day dial: a small clock showing the time of day.
    const cx = 312;
    const cy = 38;
    ctx.fillStyle = 'rgba(10,18,12,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = world.isNight() ? '#1b2340' : world.isDusk() ? '#e8833a' : '#7ec8e3';
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, Math.PI * 2); ctx.fill();
    const hand = (s.time / DAY_LENGTH) * Math.PI * 2 - Math.PI / 2;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hand) * 13, cy + Math.sin(hand) * 13); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${s.day}/${WIN_DAYS}`, cx, cy + 34);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = 'bold 14px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(`Score ${s.score}   Best ${best}`, 56, 92);
    ctx.font = '12px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(`Seed ${s.seed}`, 56, 110);
    if (p.torch > 0) {
      ctx.fillStyle = '#ffd23c';
      ctx.font = 'bold 12px Trebuchet MS, Verdana, sans-serif';
      ctx.fillText(`Torch ${Math.ceil(p.torch)}s`, 56, 128);
    }
    // Inventory: 6 slots — wood, stone, fronds, berries, meals, torch.
    const slots = [
      ['wood', s.inv.wood], ['stone', s.inv.stone], ['frond', s.inv.frond],
      ['berry', s.inv.berry], ['meal', s.inv.meal], ['torch', p.torch > 0 ? Math.ceil(p.torch) : 0],
    ];
    const slotX = VIEW_WIDTH / 2 - slots.length * 31;
    slots.forEach(([kind, n], i) => {
      const x = slotX + i * 62;
      const y = VIEW_HEIGHT - 64;
      ctx.fillStyle = 'rgba(10,18,12,0.6)';
      roundRect(ctx, x, y, 54, 54, 9); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
      roundRect(ctx, x, y, 54, 54, 9); ctx.stroke();
      drawItemIcon(ctx, kind, x + 27, y + 20);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 14px Trebuchet MS, Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(n), x + 27, y + 46);
      ctx.textAlign = 'left';
    });
    // Recipe progress: the next build, with what is still missing.
    const next = s.fires.length === 0
      ? { name: 'Campfire [1]', cost: COSTS.campfire }
      : s.shelters.length === 0
        ? { name: 'Shelter [2]', cost: COSTS.shelter }
        : { name: 'Torch [3]', cost: COSTS.torch };
    const have = Object.entries(next.cost).map(([k, v]) => `${k} ${Math.min(s.inv[k], v)}/${v}`).join('  ');
    ctx.fillStyle = 'rgba(10,18,12,0.55)';
    const chipW = 30 + ctx.measureText(`${next.name}: ${have}`).width;
    roundRect(ctx, VIEW_WIDTH - chipW - 16, 18, chipW, 26, 8); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(`${next.name}: ${have}`, VIEW_WIDTH - chipW - 2, 36);
    // Toast and contextual hint, bottom centre above the inventory.
    if (s.toastTime > 0 && s.toast) {
      ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
      const w = ctx.measureText(s.toast).width + 28;
      ctx.fillStyle = 'rgba(10,18,12,0.65)';
      roundRect(ctx, VIEW_WIDTH / 2 - w / 2, VIEW_HEIGHT - 128, w, 30, 9); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(s.toast, VIEW_WIDTH / 2, VIEW_HEIGHT - 107);
      ctx.textAlign = 'left';
    }
    const hint = world.nearestHint();
    if (hint && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '13px Trebuchet MS, Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(hint, VIEW_WIDTH / 2, VIEW_HEIGHT - 140);
      ctx.textAlign = 'left';
    }
    // Controls reminder, small, top-right under the recipe chip.
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '12px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Click chop · E pick/sleep · 1 fire · 2 shelter · 3 torch · 4 cook · Q berry · F meal · X shake · P pause', VIEW_WIDTH - 16, 58);
    ctx.textAlign = 'left';
  }

  function overlay(title, lines, best, world) {
    ctx.fillStyle = 'rgba(8, 20, 28, 0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 64px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(title, VIEW_WIDTH / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '20px Trebuchet MS, Verdana, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, VIEW_WIDTH / 2, 310 + i * 32));
    ctx.font = '15px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`Best score ${best}   ·   Seed ${world.state.seed}`, VIEW_WIDTH / 2, 310 + lines.length * 32 + 24);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best, dtReal = 1 / 60) {
    time += dtReal;
    const s = world.state;
    const cam = camera(s, dtReal);
    drawWater(cam);
    drawIsland(cam, s);
    // Depth order: everything that stands on the island is sorted by its
    // base y, so the player walks behind a shelter roof when north of it
    // and in front of the campfire when south of it. The fire's glow is
    // the only part drawn after the darkness, so the fireplace still
    // reads at night through foliage.
    const drawables = [];
    for (const d of s.drift) if (!d.taken) drawables.push({ y: d.y, fn: () => drawDrift(sx(cam, d.x), sy(cam, d.y), d.angle) });
    for (const b of s.bushes) drawables.push({ y: b.y, fn: () => drawBush(sx(cam, b.x), sy(cam, b.y), b.berries) });
    for (const r of s.rocks) if (r.alive) drawables.push({ y: r.y, fn: () => drawRock(sx(cam, r.x), sy(cam, r.y), r.size, r.shake, r.hits) });
    for (const t of s.trees) drawables.push({ y: t.y, fn: () => drawPalm(sx(cam, t.x), sy(cam, t.y), t.lean, t.shake, t.alive) });
    for (const sh of s.shelters) drawables.push({ y: sh.y, fn: () => drawShelter(sx(cam, sh.x), sy(cam, sh.y)) });
    for (const f of s.fires) drawables.push({ y: f.y, fn: () => drawFireBody(sx(cam, f.x), sy(cam, f.y)) });
    drawables.push({ y: s.player.y, fn: () => drawPlayer(cam, s) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(cam);
    drawDarkness(cam, s, world);
    // Wisps glow in the dark: drawn after the darkness so the threat is
    // always readable at night, even at the firelight edge.
    for (const w of s.wisps) drawWisp(cam, w);
    // Fire glow only, after the darkness: the fireplace stays visible at
    // night without covering the player.
    for (const f of s.fires) drawFireHalo(sx(cam, f.x), sy(cam, f.y));
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHUD(world, screen, best);
    if (screen === SCREEN_TITLE) {
      overlay('EMBER ISLE', [
        'A lone castaway. One small island. Three days to survive.',
        'Chop palms, mine stone, pick berries. Build a campfire before dark —',
        'the gloom wisps hunt at night, and only firelight holds them back.',
        '',
        'Press Space or click to start.  Tap the island on touch screens.',
      ], best, world);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or Space to keep playing.'], best, world);
    } else if (screen === SCREEN_OVER) {
      overlay('THE ISLE CLAIMS YOU', [
        `You survived ${s.day - 1} day${s.day - 1 === 1 ? '' : 's'} and scored ${s.score}.`,
        'Press R or Space to try again.',
      ], best, world);
    } else if (screen === SCREEN_WIN) {
      overlay('YOU SURVIVED!', [
        `Three dawns on Ember Isle. Score ${s.score}.`,
        'Press R to play again, or C to keep wandering.',
      ], best, world);
    }
  }

  return { draw, feedback, toggleShake };
}

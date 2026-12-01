// Every pixel of Ember Isle: the island, its water and weather, the castaway,
// the wisps, firelight and the night, plus the HUD and the title, pause,
// game-over and win screens. Canvas 2D only, no images.
import {
  COSTS,
  DAY_LENGTH,
  DAWN_END,
  DAY_END,
  DUSK_END,
  FIRE_LIGHT,
  GRASS_RADIUS,
  PLAYER,
  SAND_RADIUS,
  TORCH_LIGHT,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  VITALS,
  WIN_DAYS,
  WORLD_RADIUS,
} from './config.js';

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
    c.beginPath();
    c.arc(x + 9, y, 6, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#8a5a33';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x + 9, y, 3, 0, Math.PI * 2);
    c.stroke();
  } else if (kind === 'stone') {
    c.fillStyle = '#8d8d94';
    c.beginPath();
    c.ellipse(x, y, 10, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#b9b9c0';
    c.beginPath();
    c.ellipse(x - 2, y - 2, 5, 3.5, -0.3, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'frond') {
    c.strokeStyle = '#3f8f3a';
    c.lineWidth = 3;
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
    c.beginPath();
    c.arc(x - 5, y + 2, 2, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = '#e8a33d';
    c.beginPath();
    c.ellipse(x, y + 2, 10, 6, 0, 0, Math.PI);
    c.fill();
    c.fillRect(x - 10, y - 4, 20, 6);
    c.fillStyle = '#ff5a5a';
    c.beginPath();
    c.arc(x - 4, y - 3, 2.5, 0, Math.PI * 2);
    c.arc(x + 4, y - 3, 2.5, 0, Math.PI * 2);
    c.fill();
  }
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 7);
  ctx.fill();
  ctx.fillStyle = '#243020';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(8, w * Math.min(1, frac)), h, 5);
    ctx.fill();
  }
  if (icon === 'heart') drawHeart(ctx, x - 16, y + h / 2 + 2, 11);
  else drawDrumstick(ctx, x - 16, y + h / 2, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 12px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w - 6, y + h / 2 + 1);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lctx = light.getContext('2d');
  let time = 0;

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

  // The camera's centre in world coordinates: the player, clamped so the
  // view never drifts far off the island.
  function camera(state) {
    const p = state.player;
    const cx = Math.max(-420, Math.min(420, p.x));
    const cy = Math.max(-320, Math.min(320, p.y));
    return { x: cx, y: cy };
  }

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
      const x = Math.cos(a) * r - cam.x + VIEW_WIDTH / 2;
      const y = Math.sin(a) * r - cam.y + VIEW_HEIGHT / 2;
      ctx.beginPath();
      ctx.arc(x, y, 26 + (i % 3) * 9, a, a + 1.1);
      ctx.stroke();
    }
  }

  function drawIsland(cam, state) {
    const cx = VIEW_WIDTH / 2 - cam.x;
    const cy = VIEW_HEIGHT / 2 - cam.y;
    ctx.fillStyle = SAND;
    ctx.beginPath();
    ctx.arc(cx, cy, SAND_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GRASS;
    ctx.beginPath();
    ctx.arc(cx, cy, GRASS_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = GRASS_DARK;
    for (let i = 0; i < 60; i += 1) {
      const a = i * 2.39996;
      const r = (i * 97) % GRASS_RADIUS;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, 26 + (i % 4) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of state.tufts) {
      const x = t.x - cam.x + VIEW_WIDTH / 2;
      const y = t.y - cam.y + VIEW_HEIGHT / 2;
      ctx.strokeStyle = '#4c8438';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(t.angle) * 7, y - 9);
      ctx.moveTo(x + 4, y);
      ctx.lineTo(x + 4 + Math.cos(t.angle + 1) * 6, y - 8);
      ctx.stroke();
    }
    for (const f of state.flowers) {
      const x = f.x - cam.x + VIEW_WIDTH / 2;
      const y = f.y - cam.y + VIEW_HEIGHT / 2;
      ctx.fillStyle = f.hue;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPalm(ctx2, x, y, lean, shake, alive) {
    if (!alive) {
      ctx2.strokeStyle = '#6e4525';
      ctx2.lineWidth = 7;
      ctx2.beginPath();
      ctx2.moveTo(x, y);
      ctx2.lineTo(x + 26, y + 8);
      ctx2.stroke();
      ctx2.fillStyle = '#3f8f3a';
      ctx2.beginPath();
      ctx2.arc(x + 34, y + 10, 12, 0, Math.PI * 2);
      ctx2.fill();
      return;
    }
    const sway = Math.sin(time * 1.1 + x * 0.01) * 0.03 + lean;
    const shx = shake > 0 ? Math.sin(time * 40) * shake * 14 : 0;
    const topX = x + Math.sin(sway) * 34 + shx;
    const topY = y - 52;
    ctx2.strokeStyle = '#8a5a33';
    ctx2.lineWidth = 9;
    ctx2.beginPath();
    ctx2.moveTo(x, y);
    ctx2.quadraticCurveTo(x + Math.sin(sway) * 16, y - 26, topX, topY);
    ctx2.stroke();
    ctx2.fillStyle = '#3f8f3a';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + sway;
      ctx2.beginPath();
      ctx2.ellipse(topX + Math.cos(a) * 20, topY + Math.sin(a) * 8 + 4, 24, 8, a, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.fillStyle = '#6b4a1f';
    ctx2.beginPath();
    ctx2.arc(topX - 6, topY + 6, 4, 0, Math.PI * 2);
    ctx2.arc(topX + 6, topY + 6, 4, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawRock(ctx2, x, y, size, shake) {
    const shx = shake > 0 ? Math.sin(time * 38) * shake * 8 : 0;
    ctx2.fillStyle = '#7e7e88';
    ctx2.beginPath();
    ctx2.ellipse(x + shx, y, 22 * size, 16 * size, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#9a9aa4';
    ctx2.beginPath();
    ctx2.ellipse(x + shx - 5, y - 5, 12 * size, 8 * size, -0.3, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#5f5f68';
    ctx2.beginPath();
    ctx2.ellipse(x + shx + 6, y + 5, 8 * size, 5 * size, 0.4, 0, Math.PI * 2);
    ctx2.fill();
  }

  function drawBush(ctx2, x, y, berries) {
    ctx2.fillStyle = '#2f7d33';
    ctx2.beginPath();
    ctx2.arc(x - 10, y, 13, 0, Math.PI * 2);
    ctx2.arc(x + 10, y, 13, 0, Math.PI * 2);
    ctx2.arc(x, y - 9, 14, 0, Math.PI * 2);
    ctx2.fill();
    if (berries > 0) {
      ctx2.fillStyle = '#ff5a5a';
      for (let i = 0; i < berries; i += 1) {
        ctx2.beginPath();
        ctx2.arc(x - 8 + i * 8, y - 6 + (i % 2) * 7, 3.5, 0, Math.PI * 2);
        ctx2.fill();
      }
    }
  }

  function drawFire(ctx2, x, y) {
    const flick = Math.sin(time * 11 + x) * 2 + Math.sin(time * 23) * 1.5;
    ctx2.fillStyle = '#6e4525';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 6, 26, 8, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.strokeStyle = '#8a5a33';
    ctx2.lineWidth = 6;
    ctx2.beginPath();
    ctx2.moveTo(x - 18, y + 4);
    ctx2.lineTo(x + 18, y + 8);
    ctx2.moveTo(x + 18, y + 4);
    ctx2.lineTo(x - 18, y + 8);
    ctx2.stroke();
    ctx2.fillStyle = '#ff7a1a';
    ctx2.beginPath();
    ctx2.moveTo(x - 13, y + 2);
    ctx2.quadraticCurveTo(x - 8, y - 22 - flick, x, y - 30 - flick * 2);
    ctx2.quadraticCurveTo(x + 8, y - 22 - flick, x + 13, y + 2);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#ffd23c';
    ctx2.beginPath();
    ctx2.moveTo(x - 7, y + 2);
    ctx2.quadraticCurveTo(x - 4, y - 14 - flick, x, y - 19 - flick);
    ctx2.quadraticCurveTo(x + 4, y - 14 - flick, x + 7, y + 2);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawShelter(ctx2, x, y) {
    ctx2.fillStyle = '#a9804e';
    ctx2.beginPath();
    ctx2.moveTo(x - 42, y + 14);
    ctx2.lineTo(x, y - 34);
    ctx2.lineTo(x + 42, y + 14);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#7a5a30';
    ctx2.beginPath();
    ctx2.moveTo(x - 14, y + 14);
    ctx2.lineTo(x, y - 12);
    ctx2.lineTo(x + 14, y + 14);
    ctx2.closePath();
    ctx2.fill();
    ctx2.strokeStyle = '#5f4526';
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.moveTo(x - 42, y + 14);
    ctx2.lineTo(x + 42, y + 14);
    ctx2.stroke();
  }

  function drawWisp(ctx2, x, y, hp) {
    const bob = Math.sin(time * 3 + x * 0.05) * 4;
    const wob = Math.sin(time * 5 + y * 0.05) * 3;
    const grad = ctx2.createRadialGradient(x, y + bob, 2, x, y + bob, 26);
    grad.addColorStop(0, 'rgba(58, 48, 96, 0.95)');
    grad.addColorStop(1, 'rgba(24, 20, 48, 0.55)');
    ctx2.fillStyle = grad;
    ctx2.beginPath();
    ctx2.ellipse(x + wob, y + bob, 17, 20 + Math.sin(time * 4) * 2, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#c9a7ff';
    ctx2.beginPath();
    ctx2.arc(x + wob - 6, y + bob - 4, 3.2, 0, Math.PI * 2);
    ctx2.arc(x + wob + 6, y + bob - 4, 3.2, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#1a1430';
    ctx2.beginPath();
    ctx2.arc(x + wob - 6, y + bob - 4, 1.4, 0, Math.PI * 2);
    ctx2.arc(x + wob + 6, y + bob - 4, 1.4, 0, Math.PI * 2);
    ctx2.fill();
    if (hp < 50) {
      ctx2.fillStyle = 'rgba(0,0,0,0.5)';
      ctx2.fillRect(x - 14, y + bob - 30, 28, 4);
      ctx2.fillStyle = '#b388ff';
      ctx2.fillRect(x - 14, y + bob - 30, 28 * (hp / 50), 4);
    }
  }

  function drawPlayer(ctx2, x, y, p) {
    const walking = p.moving ? Math.sin(time * 11) * 3 : 0;
    const blink = p.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    if (blink) ctx2.globalAlpha = 0.45;
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 14, 14, 5, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#f2c184';
    ctx2.beginPath();
    ctx2.arc(x, y, 11, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#e4572e';
    ctx2.beginPath();
    ctx2.arc(x, y + 10, 12, 0, Math.PI);
    ctx2.fill();
    ctx2.fillRect(x - 12, y + 8, 24, 4);
    ctx2.fillStyle = '#2b2b2b';
    ctx2.fillRect(x - 3, y - 2, 6, 3);
    ctx2.fillStyle = '#e8b23a';
    ctx2.beginPath();
    ctx2.ellipse(x, y - 8, 15, 5, 0, Math.PI, 0);
    ctx2.fill();
    ctx2.fillStyle = '#c98f2b';
    ctx2.fillRect(x - 5, y - 16, 10, 9);
    ctx2.strokeStyle = '#8a5a33';
    ctx2.lineWidth = 4;
    const aim = p.swing > 0 ? p.swingAngle : Math.atan2(p.faceY, p.faceX);
    const sw = p.swing > 0 ? Math.sin((1 - p.swing / 0.38) * Math.PI) * 0.9 : 0;
    const hx = x + Math.cos(aim + sw) * 22;
    const hy = y + 6 + Math.sin(aim + sw) * 22;
    ctx2.beginPath();
    ctx2.moveTo(x + Math.cos(aim) * 10, y + 8);
    ctx2.lineTo(hx, hy);
    ctx2.stroke();
    ctx2.fillStyle = '#c8ccd4';
    ctx2.beginPath();
    ctx2.arc(hx, hy, 6, 0, Math.PI * 2);
    ctx2.fill();
    if (p.torch > 0) {
      ctx2.fillStyle = '#ffb347';
      ctx2.beginPath();
      ctx2.arc(x - 16, y - 6 + walking, 5 + Math.sin(time * 13) * 1.5, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.globalAlpha = 1;
  }

  function drawLighting(cam, state, dark) {
    lctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lctx.fillStyle = `rgba(8, 12, 34, ${dark})`;
    lctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, radius, strength) => {
      const x = wx - cam.x + VIEW_WIDTH / 2;
      const y = wy - cam.y + VIEW_HEIGHT / 2;
      const g = lctx.createRadialGradient(x, y, 10, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, radius, 0, Math.PI * 2);
      lctx.fill();
    };
    for (const f of state.fires) hole(f.x, f.y, FIRE_LIGHT, 0.95);
    const p = state.player;
    if (p.torch > 0) hole(p.x, p.y, TORCH_LIGHT, 0.9);
    hole(p.x, p.y, 120, 0.55);
    lctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(light, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const f of state.fires) {
      const x = f.x - cam.x + VIEW_WIDTH / 2;
      const y = f.y - cam.y + VIEW_HEIGHT / 2;
      const g = ctx.createRadialGradient(x, y, 8, x, y, FIRE_LIGHT * 0.8);
      g.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
      g.addColorStop(1, 'rgba(255, 150, 50, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, FIRE_LIGHT * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(world, state, screen) {
    const p = state.player;
    const inv = state.inv;
    ctx.textBaseline = 'alphabetic';
    bar(ctx, 46, 18, 210, 18, p.hp / VITALS.maxHealth, p.hp < 30 ? '#e5484d' : '#5ec95e', `${Math.ceil(p.hp)}`, 'heart');
    bar(ctx, 46, 44, 210, 18, p.hunger / VITALS.maxHunger, p.hunger < 25 ? '#e8a33d' : '#f2c14e', `${Math.ceil(p.hunger)}`, 'food');
    ctx.textBaseline = 'alphabetic';

    const t = state.time;
    const isNight = t >= DUSK_END;
    const clockFrac = t / DAY_LENGTH;
    ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
    roundRect(ctx, VIEW_WIDTH / 2 - 130, 14, 260, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Day ${state.day} of ${WIN_DAYS}`, VIEW_WIDTH / 2, 35);
    ctx.font = '15px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = isNight ? '#c9a7ff' : '#ffe9a8';
    const clockLabel = t < DAWN_END ? 'Dawn' : t < DAY_END ? 'Daytime' : t < DUSK_END ? 'Dusk' : 'Night';
    ctx.fillText(clockLabel, VIEW_WIDTH / 2, 54);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH / 2 + 112, 37, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(VIEW_WIDTH / 2 + 112 + Math.cos(clockFrac * Math.PI * 2 - Math.PI / 2) * 12, 37 + Math.sin(clockFrac * Math.PI * 2 - Math.PI / 2) * 12, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
    roundRect(ctx, VIEW_WIDTH - 178, 14, 164, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`Score ${state.score}`, VIEW_WIDTH - 28, 33);
    ctx.font = '13px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`Wisps banished ${state.banished}`, VIEW_WIDTH - 28, 52);

    const slots = [
      ['wood', inv.wood, 'Wood'],
      ['stone', inv.stone, 'Stone'],
      ['frond', inv.frond, 'Fronds'],
      ['berry', inv.berry, 'Berries'],
      ['meal', inv.meal, 'Meals'],
    ];
    const slotW = 86;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = (VIEW_WIDTH - totalW) / 2;
    const sy = VIEW_HEIGHT - 96;
    for (const [icon, count, name] of slots) {
      ctx.fillStyle = 'rgba(10, 18, 12, 0.6)';
      roundRect(ctx, sx, sy, slotW, 52, 9);
      ctx.fill();
      drawItemIcon(ctx, icon, sx + 20, sy + 24);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px Trebuchet MS, Verdana, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(String(count), sx + slotW - 10, sy + 30);
      ctx.font = '11px Trebuchet MS, Verdana, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.textAlign = 'left';
      ctx.fillText(name, sx + 8, sy + 46);
      sx += slotW + 8;
    }

    ctx.fillStyle = 'rgba(10, 18, 12, 0.55)';
    roundRect(ctx, 14, VIEW_HEIGHT - 40, VIEW_WIDTH - 28, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '14px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'center';
    const hint = state.toastTime > 0 ? state.toast : '';
    const buildLine = `1 Campfire (${COSTS.campfire.wood} wood + ${COSTS.campfire.stone} stone)   2 Shelter (${COSTS.shelter.wood} wood + ${COSTS.shelter.frond} fronds)   3 Torch (${COSTS.torch.wood} wood + ${COSTS.torch.frond} frond)   4 Cook (1 berry at fire)   Q Eat   F Meal   E Gather   Shift Sprint`;
    ctx.fillText(hint || buildLine, VIEW_WIDTH / 2, VIEW_HEIGHT - 21);
    if (screen === SCREEN_PLAY && !hint) {
      const near = world.nearestHint();
      if (near) {
        ctx.fillStyle = '#ffe9a8';
        ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
        ctx.fillText(near, VIEW_WIDTH / 2, VIEW_HEIGHT - 108);
      }
    }
    if (p.torch > 0) {
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 14px Trebuchet MS, Verdana, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Torch ${Math.ceil(p.torch)}s`, 16, 92);
    }
    if (p.hp < 30 || p.hunger < 20) {
      const pulse = 0.10 + 0.08 * Math.sin(time * 5);
      ctx.fillStyle = `rgba(200, 30, 30, ${pulse})`;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
  }

  function panel(title, lines, foot) {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.62)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    const w = 640;
    const h = 130 + lines.length * 30;
    const x = (VIEW_WIDTH - w) / 2;
    const y = (VIEW_HEIGHT - h) / 2 - 20;
    ctx.fillStyle = 'rgba(16, 26, 18, 0.92)';
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#e8b23a';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 44px Trebuchet MS, Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_WIDTH / 2, y + 66);
    ctx.fillStyle = '#fff';
    ctx.font = '18px Trebuchet MS, Verdana, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_WIDTH / 2, y + 108 + i * 30);
    });
    if (foot) {
      ctx.fillStyle = '#ffe9a8';
      ctx.font = 'bold 17px Trebuchet MS, Verdana, sans-serif';
      ctx.fillText(foot, VIEW_WIDTH / 2, y + h - 24);
    }
  }

  function draw(world, screen, best) {
    time += 1 / 60;
    const state = world.state;
    const cam = camera(state);
    const dark = screen === SCREEN_TITLE ? 0.12 : world.darkness();
    drawWater(cam);
    drawIsland(cam, state);
    const toScreen = (x, y) => ({ x: x - cam.x + VIEW_WIDTH / 2, y: y - cam.y + VIEW_HEIGHT / 2 });
    const drawables = [];
    for (const d of state.drift) {
      if (d.taken) continue;
      drawables.push({ y: d.y, fn: (c) => {
        const s = toScreen(d.x, d.y);
        c.strokeStyle = '#8a5a33';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(s.x - 14, s.y);
        c.lineTo(s.x + 14, s.y + 4);
        c.stroke();
        c.strokeStyle = '#6e4525';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(s.x - 8, s.y - 3);
        c.lineTo(s.x + 8, s.y + 1);
        c.stroke();
      } });
    }
    for (const b of state.bushes) {
      drawables.push({ y: b.y, fn: (c) => {
        const s = toScreen(b.x, b.y);
        drawBush(c, s.x, s.y, b.berries);
      } });
    }
    for (const r of state.rocks) {
      drawables.push({ y: r.y, fn: (c) => {
        const s = toScreen(r.x, r.y);
        drawRock(c, s.x, s.y, r.size, r.shake);
      } });
    }
    for (const t of state.trees) {
      drawables.push({ y: t.y, fn: (c) => {
        const s = toScreen(t.x, t.y);
        drawPalm(c, s.x, s.y, t.lean, t.shake, t.alive);
      } });
    }
    for (const s of state.shelters) {
      drawables.push({ y: s.y, fn: (c) => {
        const p = toScreen(s.x, s.y);
        drawShelter(c, p.x, p.y);
      } });
    }
    for (const f of state.fires) {
      drawables.push({ y: f.y, fn: (c) => {
        const p = toScreen(f.x, f.y);
        drawFire(c, p.x, p.y);
      } });
    }
    for (const w of state.wisps) {
      drawables.push({ y: w.y, fn: (c) => {
        const p = toScreen(w.x, w.y);
        drawWisp(c, p.x, p.y, w.hp);
      } });
    }
    drawables.push({ y: state.player.y, fn: (c) => {
      const p = toScreen(state.player.x, state.player.y);
      drawPlayer(c, p.x, p.y, state.player);
    } });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn(ctx);

    const night = state.time >= DUSK_END;
    if (night) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const f of state.fireflies) {
        const s = toScreen(f.x, f.y);
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(f.phase));
        ctx.globalAlpha = glow * 0.9;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (const c of state.clouds) {
      const s = toScreen(c.x, c.y);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, c.scale, c.scale * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dark > 0.02) drawLighting(cam, state, dark);

    // Wisp eyes shine through the dark, so the threat reads at night.
    if (state.wisps.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const w of state.wisps) {
        const s = toScreen(w.x, w.y);
        const bob = Math.sin(time * 3 + w.x * 0.05) * 4;
        const glow = ctx.createRadialGradient(s.x, s.y + bob, 1, s.x, s.y + bob, 26);
        glow.addColorStop(0, 'rgba(179, 136, 255, 0.35)');
        glow.addColorStop(1, 'rgba(179, 136, 255, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y + bob, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d9c2ff';
        ctx.beginPath();
        ctx.arc(s.x - 6, s.y + bob - 4, 3.4, 0, Math.PI * 2);
        ctx.arc(s.x + 6, s.y + bob - 4, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawHud(world, state, screen);
    if (screen === SCREEN_TITLE) {
      panel('EMBER ISLE', [
        'A lone castaway. One small island. Three days to survive.',
        'Chop palms, mine stone, pick emberberries. Build a campfire',
        'and a shelter before dark — the gloom wisps hunt at night.',
        'WASD move · Click chop & fight · E gather · 1-4 build · Q eat',
      ], 'Click or press Space to begin');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['The island waits. The wisps do not.', ''], 'Press P or click to carry on');
    } else if (screen === SCREEN_OVER) {
      panel('THE ISLE CLAIMS YOU', [
        `You survived ${state.day - 1} day${state.day - 1 === 1 ? '' : 's'} and scored ${state.score}.`,
        `Wood ${state.inv.wood} · Stone ${state.inv.stone} · Wisps banished ${state.banished}`,
        `Best score on this island: ${best}`,
      ], 'Press R or click to try again');
    } else if (screen === SCREEN_WIN) {
      panel('YOU SURVIVED EMBER ISLE!', [
        `Three dawns, three nights — and you are still here.`,
        `Final score ${state.score} · Wisps banished ${state.banished}`,
        `Best score on this island: ${best}`,
      ], 'Press R to play again, or keep wandering with C');
    }
  }

  return { draw, resize };
}

// Juice: floating damage numbers, particle motes, projectiles, screen shake.
// Pure presentation — nothing here touches game state.

import { BOARD_X, BOARD_Y, TILE_PX } from './config.js';

export function tileCenterPx(x, y) {
  return { px: BOARD_X + x * TILE_PX + TILE_PX / 2, py: BOARD_Y + y * TILE_PX + TILE_PX / 2 };
}

export function createEffectsLayer() {
  return { floaters: [], particles: [], projectiles: [], shake: 0, rings: [] };
}

export function spawnFloatingText(fx, x, y, text, color, big) {
  const { px, py } = tileCenterPx(x, y);
  fx.floaters.push({ px: px + (Math.random() * 16 - 8), py: py - 34, text, color, big: !!big, age: 0, life: 1100 });
}

export function spawnMotes(fx, x, y, color, count) {
  const { px, py } = tileCenterPx(x, y);
  for (let i = 0; i < (count || 14); i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 18 + Math.random() * 55;
    fx.particles.push({
      px, py, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 34,
      color, size: 2 + Math.random() * 3.4, age: 0, life: 620 + Math.random() * 520,
    });
  }
}

export function spawnHealSparkles(fx, x, y) {
  const { px, py } = tileCenterPx(x, y);
  for (let i = 0; i < 16; i++) {
    fx.particles.push({
      px: px + (Math.random() * 44 - 22), py: py + 16 - Math.random() * 10,
      vx: 0, vy: -(30 + Math.random() * 40), color: '#a7f3c0',
      size: 2 + Math.random() * 2.6, age: 0, life: 760,
    });
  }
}

export function spawnShockwaveRing(fx, x, y, color) {
  const { px, py } = tileCenterPx(x, y);
  fx.rings.push({ px, py, radius: 8, color, age: 0, life: 560 });
}

export function launchProjectile(fx, from, to, kind) {
  const a = tileCenterPx(from.x, from.y);
  const b = tileCenterPx(to.x, to.y);
  fx.projectiles.push({
    fromPx: a.px, fromPy: a.py - 18, toPx: b.px, toPy: b.py - 14,
    kind: kind || 'arrow', age: 0, life: 300,
  });
}

export function addScreenShake(fx, amount) {
  fx.shake = Math.max(fx.shake, amount);
}

export function updateEffects(fx, deltaMs) {
  const step = (list) => {
    for (const item of list) item.age += deltaMs;
    return list.filter((item) => item.age < item.life);
  };
  fx.floaters = step(fx.floaters);
  fx.particles = step(fx.particles);
  fx.projectiles = step(fx.projectiles);
  fx.rings = step(fx.rings);
  for (const p of fx.particles) {
    p.px += p.vx * deltaMs / 1000;
    p.py += p.vy * deltaMs / 1000;
    p.vy += 66 * deltaMs / 1000;
  }
  if (fx.shake > 0) fx.shake = Math.max(0, fx.shake - deltaMs * 0.02);
}

export function drawEffects(ctx, fx) {
  for (const ring of fx.rings) {
    const t = ring.age / ring.life;
    ctx.save();
    ctx.globalAlpha = (1 - t) * 0.8;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ring.px, ring.py, 10 + t * 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const p of fx.particles) {
    ctx.save();
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.px, p.py, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const shot of fx.projectiles) {
    const t = shot.age / shot.life;
    const px = shot.fromPx + (shot.toPx - shot.fromPx) * t;
    const py = shot.fromPy + (shot.toPy - shot.fromPy) * t - Math.sin(t * Math.PI) * 42;
    ctx.save();
    if (shot.kind === 'ember') {
      ctx.fillStyle = '#ffb84d';
      ctx.shadowColor = '#ff7a3c';
      ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    } else if (shot.kind === 'bile') {
      ctx.fillStyle = '#9be15d';
      ctx.shadowColor = '#5da83c';
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (shot.kind === 'wave') {
      ctx.strokeStyle = '#7fe8ff';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, py, 9, 0.4, Math.PI * 1.5); ctx.stroke();
    } else {
      const angle = Math.atan2(shot.toPy - shot.fromPy, shot.toPx - shot.fromPx);
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.strokeStyle = '#f3e5c3';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(11, 0); ctx.stroke();
      ctx.fillStyle = '#ffe3a3';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(8, -4); ctx.lineTo(8, 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  ctx.save();
  ctx.textAlign = 'center';
  for (const floater of fx.floaters) {
    const t = floater.age / floater.life;
    ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    ctx.font = '800 ' + (floater.big ? 34 : 24) + 'px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(18,10,32,0.9)';
    const py = floater.py - t * 46;
    ctx.strokeText(floater.text, floater.px, py);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.px, py);
  }
  ctx.restore();
}

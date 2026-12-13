// All art is drawn in code: dusk terrain, code-drawn keepers and husks with
// one silhouette per kind, status pips and intent icons. No image files.

import { TILE_PX } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawTerrainTile(ctx, terrain, px, py, checker, timeMs, burning) {
  const s = TILE_PX;
  let base;
  if (terrain === '~') base = checker ? '#1d4e6e' : '#1a4563';
  else if (terrain === '=') base = checker ? '#6b5a72' : '#63536c';
  else if (terrain === '^') base = checker ? '#7a6a58' : '#71624f';
  else if (terrain === 'r') base = checker ? '#2e5d4b' : '#2a5544';
  else base = checker ? '#33523f' : '#2e4a39';
  ctx.fillStyle = base;
  ctx.fillRect(px, py, s, s);
  // dusk wash, warmer on the west bank
  ctx.fillStyle = 'rgba(255,150,80,0.05)';
  ctx.fillRect(px, py, s, s / 2);

  if (terrain === '~') {
    ctx.strokeStyle = 'rgba(160,220,255,0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 20;
      const shift = ((timeMs / 26 + i * 17) % 36) - 18;
      ctx.beginPath();
      ctx.moveTo(px + 6 + shift * 0.4, wy);
      ctx.quadraticCurveTo(px + s / 2, wy - 5, px + s - 6 + shift * 0.4, wy);
      ctx.stroke();
    }
  } else if (terrain === '=') {
    ctx.strokeStyle = 'rgba(30,20,45,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 5, py + 5, s - 10, s - 10);
    ctx.beginPath();
    ctx.moveTo(px + s / 2, py + 5); ctx.lineTo(px + s / 2, py + s - 5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,140,0.16)';
    ctx.fillRect(px + 5, py + 5, s - 10, 8);
  } else if (terrain === '^') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.moveTo(px + 6, py + s - 8);
    ctx.lineTo(px + s / 2, py + 12);
    ctx.lineTo(px + s - 6, py + s - 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,170,0.85)';
    ctx.beginPath();
    ctx.moveTo(px + s / 2 - 11, py + 26);
    ctx.lineTo(px + s / 2, py + 12);
    ctx.lineTo(px + s / 2 + 11, py + 26);
    ctx.lineTo(px + s / 2 + 4, py + 21);
    ctx.lineTo(px + s / 2, py + 26);
    ctx.lineTo(px + s / 2 - 5, py + 20);
    ctx.closePath(); ctx.fill();
    drawTinyFlag(ctx, px + s - 16, py + 10, '#ffb84d');
  } else if (terrain === 'r') {
    ctx.strokeStyle = '#7fc46a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) {
      const rx = px + 10 + i * 9;
      const sway = Math.sin(timeMs / 700 + i * 1.7 + px) * 3;
      ctx.beginPath();
      ctx.moveTo(rx, py + s - 8);
      ctx.quadraticCurveTo(rx + sway, py + 34, rx + sway * 1.6, py + 14 + (i % 3) * 6);
      ctx.stroke();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.ellipse(rx + sway * 1.6, py + 12 + (i % 3) * 6, 3.4, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (terrain === 'T') {
    drawDuskPine(ctx, px + s / 2, py + s - 8);
  } else if (terrain === '#') {
    ctx.fillStyle = '#5d6474';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + s - 10);
    ctx.lineTo(px + 20, py + 26);
    ctx.lineTo(px + 42, py + 14);
    ctx.lineTo(px + s - 10, py + 34);
    ctx.lineTo(px + s - 14, py + s - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(px + 20, py + 26); ctx.lineTo(px + 42, py + 14); ctx.lineTo(px + 48, py + 30);
    ctx.lineTo(px + 30, py + 38); ctx.closePath(); ctx.fill();
  } else if (terrain === 'b') {
    drawBrazier(ctx, px + s / 2, py + s / 2, timeMs);
  } else if (terrain === 'S') {
    drawShrine(ctx, px, py, timeMs);
  } else {
    // grass tufts, deterministic per tile
    ctx.strokeStyle = 'rgba(140,210,140,0.35)';
    ctx.lineWidth = 2;
    const seed = (px * 7 + py * 13) % 29;
    for (let i = 0; i < 3; i++) {
      const gx = px + 12 + ((seed + i * 19) % 46);
      const gy = py + 18 + ((seed * 3 + i * 23) % 42);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 6, gy - 9);
      ctx.stroke();
    }
  }

  if (burning) {
    ctx.fillStyle = 'rgba(255,110,30,0.34)';
    ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
    for (let i = 0; i < 4; i++) {
      const fx = px + 14 + i * 15;
      const fh = 18 + Math.sin(timeMs / 130 + i * 2.1 + px) * 6;
      ctx.fillStyle = i % 2 ? '#ffb84d' : '#ff7a3c';
      ctx.beginPath();
      ctx.moveTo(fx - 6, py + s - 8);
      ctx.quadraticCurveTo(fx, py + s - 8 - fh, fx + 6, py + s - 8);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(16,10,30,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function drawTinyFlag(ctx, x, y, color) {
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 20); ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + 13, y + 4); ctx.lineTo(x, y + 9);
  ctx.closePath(); ctx.fill();
}

export function drawDuskPine(ctx, cx, baseY) {
  ctx.fillStyle = '#4a3428';
  ctx.fillRect(cx - 4, baseY - 16, 8, 16);
  const layers = [[30, 30], [24, 24], [17, 20]];
  let y = baseY - 12;
  for (const [halfW, h] of layers) {
    ctx.fillStyle = '#1e4034';
    ctx.beginPath();
    ctx.moveTo(cx - halfW, y);
    ctx.lineTo(cx, y - h - 14);
    ctx.lineTo(cx + halfW, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,170,90,0.20)';
    ctx.beginPath();
    ctx.moveTo(cx, y - h - 14);
    ctx.lineTo(cx + halfW, y);
    ctx.lineTo(cx, y);
    ctx.closePath(); ctx.fill();
    y -= h * 0.72;
  }
}

export function drawBrazier(ctx, cx, cy, timeMs) {
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 62);
  glow.addColorStop(0, 'rgba(255,170,70,0.5)');
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 62, cy - 62, 124, 124);
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath();
  ctx.moveTo(cx - 20, cy + 2); ctx.lineTo(cx + 20, cy + 2);
  ctx.lineTo(cx + 12, cy + 18); ctx.lineTo(cx - 12, cy + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - 3, cy + 18, 6, 14);
  for (let i = -1; i <= 1; i++) {
    const fh = 26 + Math.sin(timeMs / 120 + i * 2.4) * 7;
    ctx.fillStyle = i === 0 ? '#ffe3a3' : '#ff8c3c';
    ctx.beginPath();
    ctx.moveTo(cx + i * 10 - 7, cy + 4);
    ctx.quadraticCurveTo(cx + i * 10, cy + 4 - fh, cx + i * 10 + 7, cy + 4);
    ctx.closePath(); ctx.fill();
  }
}

export function drawShrine(ctx, px, py, timeMs) {
  const s = TILE_PX;
  const cx = px + s / 2;
  const glow = ctx.createRadialGradient(cx, py + 34, 4, cx, py + 34, 66);
  glow.addColorStop(0, 'rgba(255,200,110,0.55)');
  glow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - 20, py - 16, s + 40, s + 32);
  ctx.fillStyle = '#8a6a4a';
  ctx.fillRect(px + 12, py + 30, 7, 36);
  ctx.fillRect(px + s - 19, py + 30, 7, 36);
  ctx.fillStyle = '#b5452f';
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 32);
  ctx.lineTo(cx, py + 8);
  ctx.lineTo(px + s - 4, py + 32);
  ctx.lineTo(px + s - 12, py + 32);
  ctx.lineTo(cx, py + 17);
  ctx.lineTo(px + 12, py + 32);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(px + 18, py + 56, s - 36, 10);
  // hanging lantern, swaying
  const sway = Math.sin(timeMs / 800) * 3;
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, py + 20); ctx.lineTo(cx + sway, py + 34); ctx.stroke();
  ctx.fillStyle = '#ffcf7a';
  roundedRect(ctx, cx + sway - 8, py + 34, 16, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  roundedRect(ctx, cx + sway - 4, py + 38, 8, 12, 3);
  ctx.fill();
}

// ---- unit sprites -------------------------------------------------------
// Each kind gets its own silhouette + weapon; faction ring + HP bar + status
// pips are shared. Drawn at tile centre (cx, cy) with unit scale ~54px tall.

export function drawUnitSprite(ctx, unit, cx, cy, timeMs, options) {
  const opts = options || {};
  const bob = opts.still ? 0 : Math.sin(timeMs / 420 + unit.x * 1.3 + unit.y) * 2;
  const scale = unit.def.isBoss ? 1.45 : 1;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  // soft shadow
  ctx.fillStyle = 'rgba(8,6,20,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 26 - bob, 21, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // faction ring
  ctx.strokeStyle = unit.faction === 'hero' ? '#ffd27a' : '#7fd4ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 25 - bob, 23, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (unit.faction === 'hero') drawLanternGlow(ctx, timeMs);

  const flash = unit.flash > 0;
  const painters = {
    warden: drawWardenSprite, archer: drawArcherSprite, pyre: drawPyreSprite,
    tidecaller: drawTidecallerSprite, scout: drawScoutSprite,
    husk: drawHuskSprite, skitter: drawSkitterSprite, spitter: drawSpitterSprite,
    acolyte: drawAcolyteSprite, bellwarden: drawBellWardenSprite,
  };
  const painter = painters[unit.kind] || drawHuskSprite;
  painter(ctx, unit, flash, timeMs);
  ctx.restore();

  drawUnitOverhead(ctx, unit, cx, cy - (unit.def.isBoss ? 58 : 40));
}

function drawLanternGlow(ctx, timeMs) {
  const flicker = 0.32 + Math.sin(timeMs / 180) * 0.05;
  const glow = ctx.createRadialGradient(14, -2, 2, 14, -2, 44);
  glow.addColorStop(0, 'rgba(255,190,90,' + flicker + ')');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-34, -48, 92, 92);
}

function bodyColor(unit, flash, normal) {
  return flash ? '#ffffff' : normal;
}

function drawHead(ctx, x, y, skin, flash) {
  ctx.fillStyle = bodyColor(null, flash, skin);
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWardenSprite(ctx, unit, flash) {
  // tower shield front, spear up, teal cloak
  ctx.fillStyle = bodyColor(unit, flash, '#1f7a70');
  ctx.beginPath();
  ctx.moveTo(-13, 24); ctx.lineTo(-9, -8); ctx.lineTo(9, -8); ctx.lineTo(13, 24);
  ctx.closePath(); ctx.fill();
  drawHead(ctx, 0, -17, '#e8b98a', flash);
  ctx.fillStyle = bodyColor(unit, flash, '#2ec4b6');
  ctx.beginPath(); ctx.arc(0, -20, 10, Math.PI, Math.PI * 2); ctx.fill(); // helm
  // spear
  ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(17, 22); ctx.lineTo(23, -34); ctx.stroke();
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath(); ctx.moveTo(23, -44); ctx.lineTo(18, -32); ctx.lineTo(28, -32); ctx.closePath(); ctx.fill();
  // tower shield
  ctx.fillStyle = bodyColor(unit, flash, '#2a9d8f');
  roundedRect(ctx, -24, -12, 19, 36, 5); ctx.fill();
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.4;
  roundedRect(ctx, -24, -12, 19, 36, 5); ctx.stroke();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.arc(-14.5, 4, 4.6, 0, Math.PI * 2); ctx.fill();
  drawHandLantern(ctx, 15, 6);
}

export function drawArcherSprite(ctx, unit, flash) {
  ctx.fillStyle = bodyColor(unit, flash, '#b5772a');
  ctx.beginPath();
  ctx.moveTo(-11, 24); ctx.lineTo(-7, -8); ctx.lineTo(8, -8); ctx.lineTo(12, 24);
  ctx.closePath(); ctx.fill();
  drawHead(ctx, 0, -17, '#d99e6a', flash);
  ctx.fillStyle = bodyColor(unit, flash, '#ffb84d'); // hood
  ctx.beginPath(); ctx.arc(0, -18, 11, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -16); ctx.lineTo(0, -32); ctx.lineTo(11, -16); ctx.closePath(); ctx.fill();
  // longbow, big and readable
  ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(16, -2, 27, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,207,0.9)'; ctx.lineWidth = 1.6;
  const topX = 16 + Math.cos(-Math.PI * 0.42) * 27, topY = -2 + Math.sin(-Math.PI * 0.42) * 27;
  const botX = 16 + Math.cos(Math.PI * 0.42) * 27, botY = -2 + Math.sin(Math.PI * 0.42) * 27;
  ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(12, -2); ctx.lineTo(botX, botY); ctx.stroke();
  // quiver
  ctx.fillStyle = '#5d3a1e';
  roundedRect(ctx, -17, -14, 7, 20, 3); ctx.fill();
  ctx.strokeStyle = '#f3e5c3'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-16, -22); ctx.moveTo(-11, -14); ctx.lineTo(-10, -23); ctx.stroke();
}

export function drawPyreSprite(ctx, unit, flash, timeMs) {
  ctx.fillStyle = bodyColor(unit, flash, '#a83e1c');
  ctx.beginPath();
  ctx.moveTo(-14, 24); ctx.lineTo(-6, -10); ctx.lineTo(7, -10); ctx.lineTo(14, 24);
  ctx.closePath(); ctx.fill();
  drawHead(ctx, 0, -18, '#c98a5e', flash);
  ctx.fillStyle = bodyColor(unit, flash, '#ff7a3c'); // flame hood
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.quadraticCurveTo(-8, -34, 2, -38);
  ctx.quadraticCurveTo(4, -28, 11, -22);
  ctx.quadraticCurveTo(12, -16, 10, -13);
  ctx.closePath(); ctx.fill();
  // brazier staff with living flame
  ctx.strokeStyle = '#4a2c18'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(15, 24); ctx.lineTo(19, -18); ctx.stroke();
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath();
  ctx.moveTo(10, -18); ctx.lineTo(28, -18); ctx.lineTo(24, -9); ctx.lineTo(14, -9);
  ctx.closePath(); ctx.fill();
  const fh = 20 + Math.sin((timeMs || 0) / 130) * 4;
  ctx.fillStyle = '#ffb84d';
  ctx.beginPath();
  ctx.moveTo(12, -18); ctx.quadraticCurveTo(19, -18 - fh, 26, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.moveTo(15.5, -18); ctx.quadraticCurveTo(19, -18 - fh * 0.6, 22.5, -18); ctx.closePath(); ctx.fill();
}

export function drawTidecallerSprite(ctx, unit, flash) {
  ctx.fillStyle = bodyColor(unit, flash, '#1e7a5c');
  ctx.beginPath();
  ctx.moveTo(-12, 24); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(13, 24);
  ctx.closePath(); ctx.fill();
  // wave hem
  ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, 20);
  ctx.quadraticCurveTo(-6, 14, 0, 20);
  ctx.quadraticCurveTo(6, 26, 13, 20);
  ctx.stroke();
  drawHead(ctx, 0, -18, '#8a5a3c', flash);
  ctx.fillStyle = bodyColor(unit, flash, '#3fd68f'); // seaweed circlet
  ctx.beginPath(); ctx.arc(0, -21, 10, Math.PI, Math.PI * 2); ctx.fill();
  // wave crook
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, 24); ctx.lineTo(18, -22);
  ctx.arc(12, -22, 7, 0, Math.PI * 1.35);
  ctx.stroke();
  ctx.fillStyle = '#7fe8ff';
  ctx.beginPath(); ctx.arc(6, -27, 4.4, 0, Math.PI * 2); ctx.fill();
  drawHandLantern(ctx, -16, 4);
}

export function drawScoutSprite(ctx, unit, flash) {
  ctx.fillStyle = bodyColor(unit, flash, '#5e3a9e');
  ctx.beginPath();
  ctx.moveTo(-10, 24); ctx.lineTo(-6, -8); ctx.lineTo(7, -8); ctx.lineTo(11, 24);
  ctx.closePath(); ctx.fill();
  drawHead(ctx, 0, -17, '#e8b98a', flash);
  ctx.fillStyle = bodyColor(unit, flash, '#b388ff'); // violet hood + mask
  ctx.beginPath(); ctx.arc(0, -18, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-9, -16, 18, 6);
  ctx.fillStyle = '#171126';
  ctx.fillRect(-6, -19, 4, 2.6); ctx.fillRect(2, -19, 4, 2.6);
  // twin daggers
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(side * 13, 6); ctx.lineTo(side * 24, -8);
    ctx.stroke();
    ctx.strokeStyle = '#3a2c5e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 10, 12); ctx.lineTo(side * 13, 6); ctx.stroke();
  }
  // scarf tail
  ctx.fillStyle = bodyColor(unit, flash, '#8e6ad8');
  ctx.beginPath();
  ctx.moveTo(-8, -10); ctx.lineTo(-22, 2); ctx.lineTo(-12, 6); ctx.lineTo(-6, -2);
  ctx.closePath(); ctx.fill();
}

function drawHandLantern(ctx, x, y) {
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 3); ctx.stroke();
  ctx.fillStyle = '#ffcf7a';
  roundedRect(ctx, x - 5.5, y - 3, 11, 14, 3); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  roundedRect(ctx, x - 2.6, y, 5.2, 8, 2); ctx.fill();
}

function huskEyes(ctx, x, y, spread) {
  ctx.fillStyle = '#bdf3ff';
  ctx.shadowColor = '#7fd4ff';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(x - spread, y, 2.7, 0, Math.PI * 2);
  ctx.arc(x + spread, y, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

export function drawHuskSprite(ctx, unit, flash) {
  // broad drowned brute, long arms, barnacle shoulders
  ctx.fillStyle = bodyColor(unit, flash, '#5d7d99');
  ctx.beginPath();
  ctx.moveTo(-19, 24); ctx.lineTo(-16, -12); ctx.lineTo(16, -12); ctx.lineTo(19, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = bodyColor(unit, flash, '#47657f');
  ctx.beginPath(); ctx.ellipse(0, 6, 15, 17, 0, 0, Math.PI * 2); ctx.fill();
  // arms
  ctx.strokeStyle = bodyColor(unit, flash, '#5d7d99'); ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, -6); ctx.lineTo(-25, 18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(16, -6); ctx.lineTo(25, 18); ctx.stroke();
  ctx.lineCap = 'butt';
  drawHead(ctx, 0, -20, flash ? '#ffffff' : '#7d9db8', flash);
  huskEyes(ctx, 0, -20, 4);
  // seaweed hair + barnacles
  ctx.strokeStyle = '#2e6b54'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 5, -28);
    ctx.quadraticCurveTo(i * 6, -18, i * 7, -10 + Math.abs(i) * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#cfe8f4';
  for (const [bx, by] of [[-14, -10], [13, -8], [-8, 2]]) {
    ctx.beginPath(); ctx.arc(bx, by, 3.2, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawSkitterSprite(ctx, unit, flash) {
  // low, many-legged reed runner
  ctx.strokeStyle = bodyColor(unit, flash, '#4a7d99'); ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(side * 8, 8 + i * 5);
      ctx.lineTo(side * (20 + i * 2), 2 + i * 8);
      ctx.lineTo(side * (24 + i * 2), 22);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = bodyColor(unit, flash, '#6fa8c8');
  ctx.beginPath(); ctx.ellipse(0, 4, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = bodyColor(unit, flash, '#8fc7e8');
  ctx.beginPath(); ctx.ellipse(0, -8, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
  huskEyes(ctx, 0, -10, 4.4);
  // bone claws
  ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-10, 2); ctx.lineTo(-20, -6);
  ctx.moveTo(10, 2); ctx.lineTo(20, -6);
  ctx.stroke();
  // reed spines
  ctx.strokeStyle = '#7fc46a'; ctx.lineWidth = 2.6;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * 5, -2); ctx.lineTo(i * 7, -18 - (2 - Math.abs(i)) * 3); ctx.stroke();
  }
}

export function drawSpitterSprite(ctx, unit, flash) {
  ctx.fillStyle = bodyColor(unit, flash, '#3f8a72');
  ctx.beginPath();
  ctx.moveTo(-11, 24); ctx.lineTo(-8, -6); ctx.lineTo(8, -6); ctx.lineTo(12, 24);
  ctx.closePath(); ctx.fill();
  // swollen bile sac
  const sac = ctx.createRadialGradient(0, 6, 2, 0, 6, 15);
  sac.addColorStop(0, flash ? '#ffffff' : '#c8f79b');
  sac.addColorStop(1, flash ? '#ffffff' : '#5da83c');
  ctx.fillStyle = sac;
  ctx.beginPath(); ctx.ellipse(0, 7, 13, 14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(60,110,40,0.7)';
  for (const [bx, by] of [[-6, 2], [5, 10], [-2, 14]]) {
    ctx.beginPath(); ctx.arc(bx, by, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  drawHead(ctx, 0, -16, flash ? '#ffffff' : '#7fc4a8', flash);
  huskEyes(ctx, 0, -17, 4);
  // spitting tube
  ctx.strokeStyle = bodyColor(unit, flash, '#3f8a72'); ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(4, -12); ctx.quadraticCurveTo(16, -16, 20, -24); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.fillStyle = '#9be15d';
  ctx.beginPath(); ctx.arc(20, -25, 3.6, 0, Math.PI * 2); ctx.fill();
}

export function drawAcolyteSprite(ctx, unit, flash) {
  ctx.fillStyle = bodyColor(unit, flash, '#4a3a7d');
  ctx.beginPath();
  ctx.moveTo(-13, 24); ctx.lineTo(-7, -10); ctx.lineTo(7, -10); ctx.lineTo(13, 24);
  ctx.closePath(); ctx.fill();
  drawHead(ctx, 0, -18, flash ? '#ffffff' : '#9db8cc', flash);
  huskEyes(ctx, 0, -18, 3.8);
  // tall drowned mitre with a small bell
  ctx.fillStyle = bodyColor(unit, flash, '#6a54b8');
  ctx.beginPath();
  ctx.moveTo(-10, -22); ctx.lineTo(0, -46); ctx.lineTo(10, -22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfd8e8';
  ctx.beginPath();
  ctx.moveTo(-4, -38); ctx.lineTo(4, -38); ctx.lineTo(6, -30); ctx.lineTo(-6, -30);
  ctx.closePath(); ctx.fill();
  // censer on a chain
  ctx.strokeStyle = '#cfd8e8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(20, 12); ctx.stroke();
  ctx.fillStyle = '#8a94a8';
  ctx.beginPath(); ctx.arc(20, 16, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180,240,255,0.8)';
  ctx.beginPath(); ctx.arc(20, 14, 2.6, 0, Math.PI * 2); ctx.fill();
}

export function drawBellWardenSprite(ctx, unit, flash, timeMs) {
  // a walking bell: bronze dome body, clapper arms, glowing crack
  ctx.strokeStyle = bodyColor(unit, flash, '#4a5d75'); ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, -2); ctx.lineTo(-30, 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(20, -2); ctx.lineTo(30, 22); ctx.stroke();
  ctx.lineCap = 'butt';
  const dome = ctx.createLinearGradient(-24, -30, 24, 26);
  dome.addColorStop(0, flash ? '#ffffff' : '#7d94b0');
  dome.addColorStop(0.55, flash ? '#ffffff' : '#546a86');
  dome.addColorStop(1, flash ? '#ffffff' : '#3c4e66');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.moveTo(-25, 24);
  ctx.quadraticCurveTo(-26, -18, -12, -30);
  ctx.quadraticCurveTo(0, -38, 12, -30);
  ctx.quadraticCurveTo(26, -18, 25, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = bodyColor(unit, flash, '#2e3e55');
  ctx.fillRect(-27, 20, 54, 7);
  // crown loop
  ctx.strokeStyle = '#8a94a8'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.arc(0, -38, 7, Math.PI, Math.PI * 2); ctx.stroke();
  // glowing crack + eyes in the dark of the bell mouth
  ctx.strokeStyle = '#bdf3ff'; ctx.lineWidth = 2.4;
  ctx.shadowColor = '#7fd4ff'; ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(6, -28); ctx.lineTo(1, -14); ctx.lineTo(8, -4); ctx.lineTo(3, 8);
  ctx.stroke();
  ctx.shadowBlur = 0;
  huskEyes(ctx, -6, -16, 5);
  // barnacles + seaweed skirt
  ctx.fillStyle = '#cfe8f4';
  for (const [bx, by] of [[-18, 8], [17, 2], [-12, -20]]) {
    ctx.beginPath(); ctx.arc(bx, by, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#2e6b54'; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    const sway = Math.sin((timeMs || 0) / 500 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(i * 7, 26);
    ctx.quadraticCurveTo(i * 7 + sway, 32, i * 7 + sway * 1.6, 36);
    ctx.stroke();
  }
}

// HP bar, status pips and (for enemies) the intent icon above the head.
export function drawUnitOverhead(ctx, unit, cx, topY) {
  const w = unit.def.isBoss ? 62 : 46;
  ctx.save();
  ctx.fillStyle = 'rgba(14,9,28,0.82)';
  roundedRect(ctx, cx - w / 2 - 1.5, topY - 1.5, w + 3, 9, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = unit.faction === 'hero'
    ? (frac > 0.35 ? '#8fe388' : '#ffb84d')
    : (frac > 0.35 ? '#ff8a7a' : '#ff5a4a');
  if (frac > 0) {
    roundedRect(ctx, cx - w / 2, topY, w * frac, 6, 3);
    ctx.fill();
  }
  // status pips
  const pips = [];
  if (unit.statuses.burn > 0) pips.push(['#ff7a3c', 'B']);
  if (unit.statuses.poison > 0) pips.push(['#9be15d', 'P']);
  if (unit.statuses.soaked > 0) pips.push(['#5fc8ff', '~']);
  if (unit.statuses.pinned > 0) pips.push(['#ffd27a', '⌖']);
  pips.forEach(([color, glyph], i) => {
    const px = cx - w / 2 + 7 + i * 15;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, topY + 15, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#171126';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(glyph, px, topY + 18.6);
  });
  ctx.restore();
}

export function drawIntentBadge(ctx, kind, cx, cy) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,12,40,0.92)';
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffe3a3';
  ctx.fillStyle = '#ffe3a3';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  if (kind === 'sword') {
    ctx.beginPath(); ctx.moveTo(cx - 6, cy + 6); ctx.lineTo(cx + 5, cy - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 5, cy - 8); ctx.lineTo(cx + 8, cy - 8); ctx.lineTo(cx + 8, cy - 5); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx - 7, cy + 2); ctx.lineTo(cx - 2, cy + 7); ctx.stroke();
  } else if (kind === 'bow') {
    ctx.beginPath(); ctx.arc(cx - 2, cy, 8, -Math.PI * 0.45, Math.PI * 0.45); ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(cx + 3.6, cy - 5.6); ctx.lineTo(cx + 3.6, cy + 5.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.lineTo(cx + 7, cy); ctx.stroke();
  } else if (kind === 'cross') {
    ctx.fillRect(cx - 2, cy - 7, 4, 14);
    ctx.fillRect(cx - 7, cy - 2, 14, 4);
  } else if (kind === 'bell') {
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy + 5);
    ctx.quadraticCurveTo(cx - 7, cy - 6, cx, cy - 7);
    ctx.quadraticCurveTo(cx + 7, cy - 6, cx + 7, cy + 5);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy + 8, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

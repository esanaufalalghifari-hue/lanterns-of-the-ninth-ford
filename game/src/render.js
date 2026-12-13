// Board rendering: dusk backdrop, terrain, translucent overlays (move /
// attack / AoE / toll / threat), units, intent badges and the objective
// banner. The right-hand panel is DOM (ui.js); this file owns the canvas.

import { BOARD_H, BOARD_W, BOARD_X, BOARD_Y, CANVAS_H, CANVAS_W, PALETTE, TILE_PX, tileKey } from './config.js';
import { terrainAt } from './maps.js';
import { drawEffects, tileCenterPx } from './effects.js';
import { drawIntentBadge, drawTerrainTile, drawUnitSprite } from './sprites.js';
import { activeUnit, isBurningTile } from './state.js';

export function drawBackdrop(ctx, timeMs) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#241a45');
  sky.addColorStop(0.45, '#3a2658');
  sky.addColorStop(0.78, '#6b3a5e');
  sky.addColorStop(1, '#2a1c40');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // low dusk sun + drifting motes
  const sun = ctx.createRadialGradient(790, 54, 6, 790, 54, 190);
  sun.addColorStop(0, 'rgba(255,170,90,0.75)');
  sun.addColorStop(0.25, 'rgba(255,140,90,0.28)');
  sun.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(560, 0, 360, 260);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(790, 54, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.5)';
  for (let i = 0; i < 26; i++) {
    const mx = (i * 173 + Math.sin(timeMs / 1600 + i) * 14) % CANVAS_W;
    const my = (i * 97) % CANVAS_H;
    ctx.beginPath(); ctx.arc(mx, my, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  // distant ford hills
  ctx.fillStyle = 'rgba(24,16,48,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, 84);
  ctx.quadraticCurveTo(180, 30, 380, 72);
  ctx.quadraticCurveTo(600, 24, 920, 78);
  ctx.lineTo(920, 92); ctx.lineTo(0, 92);
  ctx.closePath(); ctx.fill();
}

export function drawObjectiveBanner(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(24,15,46,0.88)';
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  const bx = BOARD_X, by = 12, bw = BOARD_W, bh = 58;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill(); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.lanternBright;
  ctx.font = '800 25px Georgia, serif';
  ctx.fillText(state.mapDef.name, bx + 18, by + 27);
  ctx.fillStyle = PALETTE.parchment;
  ctx.font = '600 17.5px system-ui, sans-serif';
  ctx.fillText('⚑ ' + state.mapDef.objective, bx + 18, by + 50);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.parchmentDim;
  ctx.font = '700 17px system-ui, sans-serif';
  const enemiesLeft = state.units.filter((u) => u.alive && u.faction === 'enemy').length;
  ctx.fillText('Round ' + state.round + '   ·   Husks left ' + enemiesLeft
    + (state.shrine ? '   ·   Shrine ' + Math.max(0, state.shrine.hp) + '/' + state.shrine.maxHp + ' HP' : ''),
    bx + bw - 18, by + 27);
  const active = activeUnit(state);
  if (active) {
    ctx.fillStyle = active.faction === 'hero' ? '#ffe3a3' : '#a8e6ff';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(active.faction === 'hero' ? '▶ ' + active.name + ' to act' : '▶ ' + active.name + ' stirs…',
      bx + bw - 18, by + 50);
  }
  ctx.restore();
}

function fillTileOverlay(ctx, x, y, fill, edge, inset) {
  const px = BOARD_X + x * TILE_PX, py = BOARD_Y + y * TILE_PX;
  const pad = inset || 2;
  ctx.fillStyle = fill;
  ctx.fillRect(px + pad, py + pad, TILE_PX - pad * 2, TILE_PX - pad * 2);
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(px + pad + 1, py + pad + 1, TILE_PX - pad * 2 - 2, TILE_PX - pad * 2 - 2);
  }
}

function hatchTile(ctx, x, y, color) {
  const px = BOARD_X + x * TILE_PX, py = BOARD_Y + y * TILE_PX;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  for (let i = -2; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * 18, py + TILE_PX);
    ctx.lineTo(px + i * 18 + TILE_PX, py);
    ctx.stroke();
  }
  ctx.restore();
}

// view: { moveTiles:Map, attackTiles:[], aoeTiles:[], threatTiles:Set,
//         hover:{x,y}, pathPreview:[], cursor:{x,y}, mode, targetId }
export function drawBattleBoard(ctx, state, view, fx, timeMs) {
  drawBackdrop(ctx, timeMs);
  ctx.save();
  if (fx && fx.shake > 0) {
    ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  }
  drawObjectiveBanner(ctx, state);

  // board frame
  ctx.fillStyle = 'rgba(16,10,34,0.9)';
  ctx.beginPath();
  ctx.roundRect(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 14);
  ctx.fill();
  ctx.strokeStyle = '#5a4488';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 12; x++) {
      drawTerrainTile(ctx, terrainAt(state.mapDef, x, y),
        BOARD_X + x * TILE_PX, BOARD_Y + y * TILE_PX, (x + y) % 2 === 0, timeMs,
        isBurningTile(state, x, y));
    }
  }

  if (view.threatTiles) {
    for (const key of view.threatTiles) {
      const [x, y] = key.split(',').map(Number);
      fillTileOverlay(ctx, x, y, PALETTE.threatPurple, null, 5);
    }
  }
  if (state.tollZone) {
    for (let x = state.tollZone.cx - 1; x <= state.tollZone.cx + 1; x++) {
      for (let y = state.tollZone.cy - 1; y <= state.tollZone.cy + 1; y++) {
        fillTileOverlay(ctx, x, y, PALETTE.tollRed, 'rgba(255,90,90,0.95)', 2);
        hatchTile(ctx, x, y, 'rgba(255,70,80,0.5)');
      }
    }
    const centre = tileCenterPx(state.tollZone.cx, state.tollZone.cy);
    drawIntentBadge(ctx, 'bell', centre.px, centre.py - 6);
  }
  if (view.moveTiles) {
    for (const node of view.moveTiles.values()) {
      if (node.cost === 0) continue;
      fillTileOverlay(ctx, node.x, node.y, PALETTE.moveBlue, PALETTE.moveEdge, 3);
      if (node.cost >= 3) {
        const c = tileCenterPx(node.x, node.y);
        ctx.save();
        ctx.fillStyle = 'rgba(230,244,255,0.95)';
        ctx.font = '800 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(node.cost), c.px + 22, c.py + 26);
        ctx.restore();
      }
    }
  }
  if (view.attackTiles) {
    for (const tile of view.attackTiles) {
      const alsoMove = view.moveTiles && view.moveTiles.has(tileKey(tile.x, tile.y));
      if (alsoMove) {
        // Keep the blue move fill readable; mark weapon reach with a red frame.
        const px = BOARD_X + tile.x * TILE_PX, py = BOARD_Y + tile.y * TILE_PX;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,96,86,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeRect(px + 7, py + 7, TILE_PX - 14, TILE_PX - 14);
        ctx.restore();
      } else {
        fillTileOverlay(ctx, tile.x, tile.y, PALETTE.attackRed, 'rgba(255,110,100,0.55)', 5);
      }
    }
  }
  if (view.aoeTiles) {
    for (const tile of view.aoeTiles) {
      fillTileOverlay(ctx, tile.x, tile.y, PALETTE.aoeOrange, 'rgba(255,180,90,0.95)', 2);
      hatchTile(ctx, tile.x, tile.y, 'rgba(255,150,60,0.45)');
    }
  }
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 10]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.pathPreview.forEach((step, i) => {
      const c = tileCenterPx(step.x, step.y);
      if (i === 0) ctx.moveTo(c.px, c.py); else ctx.lineTo(c.px, c.py);
    });
    ctx.stroke();
    ctx.restore();
  }

  // units, back row first
  const sorted = state.units.filter((u) => u.alive).slice().sort((a, b) => a.drawY - b.drawY);
  const active = activeUnit(state);
  for (const unit of sorted) {
    const c = tileCenterPx(unit.drawX, unit.drawY);
    if (active && unit.id === active.id) {
      const pulse = 30 + Math.sin(timeMs / 240) * 3.4;
      ctx.save();
      ctx.strokeStyle = unit.faction === 'hero' ? '#ffffff' : '#a8e6ff';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(c.px, c.py + 25, pulse, pulse * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      // bouncing chevron
      const bounce = Math.abs(Math.sin(timeMs / 300)) * 7;
      ctx.fillStyle = unit.faction === 'hero' ? '#ffe3a3' : '#a8e6ff';
      ctx.beginPath();
      ctx.moveTo(c.px - 11, c.py - 62 - bounce);
      ctx.lineTo(c.px + 11, c.py - 62 - bounce);
      ctx.lineTo(c.px, c.py - 48 - bounce);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (view.targetId === unit.id) {
      ctx.save();
      ctx.strokeStyle = '#ff5a4a';
      ctx.lineWidth = 3.4;
      const r = 30;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(c.px + sx * r, c.py + sy * r - sy * 13);
        ctx.lineTo(c.px + sx * r, c.py + sy * r);
        ctx.lineTo(c.px + sx * r - sx * 13, c.py + sy * r);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawUnitSprite(ctx, unit, c.px, c.py, timeMs, { still: view.still });
    if (unit.faction === 'enemy' && view.showIntents !== false) {
      drawIntentBadge(ctx, unit.intent, c.px + 27, c.py - 34);
    }
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.045);
  }

  if (state.shrine) {
    const c = tileCenterPx(state.shrine.x, state.shrine.y);
    ctx.save();
    ctx.fillStyle = 'rgba(14,9,28,0.88)';
    ctx.beginPath(); ctx.roundRect(c.px - 37, c.py - 48, 74, 15, 7); ctx.fill();
    ctx.fillStyle = state.shrine.hp > 4 ? '#ffd27a' : '#ff8a7a';
    ctx.beginPath();
    ctx.roundRect(c.px - 35, c.py - 46, 70 * Math.max(0, state.shrine.hp / state.shrine.maxHp), 11, 5);
    ctx.fill();
    ctx.fillStyle = '#171126';
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHRINE ' + Math.max(0, state.shrine.hp) + ' HP', c.px, c.py - 37.4);
    ctx.restore();
  }
  if (state.tollZone) {
    const c = tileCenterPx(state.tollZone.cx, state.tollZone.cy);
    const labelY = BOARD_Y + (state.tollZone.cy - 1) * TILE_PX - 12;
    ctx.save();
    ctx.font = '800 15.5px system-ui, sans-serif';
    const label = '🔔 BELL TOLLS NEXT TURN — MOVE OUT!';
    const w = ctx.measureText(label).width + 26;
    ctx.fillStyle = 'rgba(80,12,24,0.92)';
    ctx.strokeStyle = '#ff8a7a';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(c.px - w / 2, labelY - 17, w, 25, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe3e3';
    ctx.textAlign = 'center';
    ctx.fillText(label, c.px, labelY);
    ctx.restore();
  }

  if (view.hover) {
    const px = BOARD_X + view.hover.x * TILE_PX, py = BOARD_Y + view.hover.y * TILE_PX;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
    ctx.restore();
  }
  if (view.cursor) {
    const px = BOARD_X + view.cursor.x * TILE_PX, py = BOARD_Y + view.cursor.y * TILE_PX;
    ctx.save();
    ctx.strokeStyle = '#ffe3a3';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([9, 6]);
    ctx.strokeRect(px + 4, py + 4, TILE_PX - 8, TILE_PX - 8);
    ctx.restore();
  }

  if (fx) drawEffects(ctx, fx);

  // vignette
  const vignette = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 330, CANVAS_W / 2, CANVAS_H / 2, 760);
  vignette.addColorStop(0, 'rgba(10,6,24,0)');
  vignette.addColorStop(1, 'rgba(10,6,24,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.restore();
}

export function drawTitleScene(ctx, state, timeMs) {
  // The ford at dusk behind the title card: reuse the map-1 board, dimmed.
  drawBattleBoard(ctx, state, { showIntents: false }, null, timeMs);
  ctx.fillStyle = 'rgba(18,10,38,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

export { tileKey };

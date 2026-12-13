// Grid movement and sight: Dijkstra move ranges with terrain costs, path
// reconstruction for the dotted preview, line of sight for ranged attacks,
// and the enemy threat overlay.

import { BOARD_COLS, BOARD_ROWS, TERRAIN_INFO, isInsideBoard, tileKey } from './config.js';
import { terrainAt } from './maps.js';

export function unitAtTile(state, x, y) {
  for (const unit of state.units) {
    if (unit.alive && unit.x === x && unit.y === y) return unit;
  }
  return null;
}

export function isTileBlocked(state, x, y) {
  if (!isInsideBoard(x, y)) return true;
  const info = TERRAIN_INFO[terrainAt(state.mapDef, x, y)];
  return !!(info && info.blocks);
}

export function moveCostInto(state, unit, x, y) {
  const terrain = terrainAt(state.mapDef, x, y);
  const info = TERRAIN_INFO[terrain];
  if (!info || info.blocks) return Infinity;
  let cost = info.moveCost;
  // Oiled Boots boon: keepers wade water and reeds for 1.
  if (unit && unit.faction === 'hero' && state.campaign.boons.includes('oilskin')
      && (terrain === '~' || terrain === 'r')) cost = 1;
  return cost;
}

export function effectiveMovePoints(state, unit) {
  let points = unit.def.move;
  if (unit.faction === 'hero' && state.campaign.boons.includes('swift')) points += 1;
  if (unit.statuses.pinned > 0) points = Math.max(1, points - 2);
  return points;
}

// Dijkstra from the unit's tile. Returns a Map key -> {x, y, cost, parentKey}.
// Enemy-occupied tiles cannot be entered; ally tiles can be passed through
// but not stopped on (handled by the caller checking occupancy).
export function tilesInMoveRange(state, unit) {
  const budget = effectiveMovePoints(state, unit);
  const best = new Map();
  const startKey = tileKey(unit.x, unit.y);
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, parentKey: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const current = frontier.shift();
    const record = best.get(tileKey(current.x, current.y));
    if (!record || current.cost > record.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.x + dx, ny = current.y + dy;
      if (!isInsideBoard(nx, ny)) continue;
      const occupant = unitAtTile(state, nx, ny);
      if (occupant && occupant.faction !== unit.faction) continue;
      const step = moveCostInto(state, unit, nx, ny);
      if (!isFinite(step)) continue;
      const total = current.cost + step;
      if (total > budget) continue;
      const key = tileKey(nx, ny);
      const known = best.get(key);
      if (!known || total < known.cost) {
        best.set(key, { x: nx, y: ny, cost: total, parentKey: tileKey(current.x, current.y) });
        frontier.push({ x: nx, y: ny, cost: total });
      }
    }
  }
  return best;
}

export function findPathTo(rangeMap, destX, destY) {
  const path = [];
  let key = tileKey(destX, destY);
  if (!rangeMap.has(key)) return null;
  while (key) {
    const node = rangeMap.get(key);
    path.unshift({ x: node.x, y: node.y });
    key = node.parentKey;
  }
  return path;
}

// Bresenham line between tile centres; dusk pines block ranged sight.
export function hasLineOfSight(state, from, to) {
  let x0 = from.x, y0 = from.y;
  const x1 = to.x, y1 = to.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
  const stepX = x0 < x1 ? 1 : -1, stepY = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let guard = 0;
  while (guard++ < 64) {
    if (x0 === x1 && y0 === y1) return true;
    const isEndpoint = (x0 === from.x && y0 === from.y);
    if (!isEndpoint) {
      const info = TERRAIN_INFO[terrainAt(state.mapDef, x0, y0)];
      if (info && info.blocksSight) return false;
    }
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += stepX; }
    if (e2 < dx) { err += dx; y0 += stepY; }
  }
  return true;
}

export function sightBlockerName(state, from, to) {
  return hasLineOfSight(state, from, to) ? null : 'dusk pine';
}

// Every tile any living enemy could attack next turn (move + weapon reach).
export function enemyThreatTiles(state) {
  const threatened = new Set();
  for (const enemy of state.units) {
    if (!enemy.alive || enemy.faction !== 'enemy') continue;
    const range = tilesInMoveRange(state, enemy);
    for (const node of range.values()) {
      if (unitAtTile(state, node.x, node.y) && !(node.x === enemy.x && node.y === enemy.y)) continue;
      for (let x = 0; x < BOARD_COLS; x++) {
        for (let y = 0; y < BOARD_ROWS; y++) {
          const dist = Math.abs(x - node.x) + Math.abs(y - node.y);
          if (dist >= enemy.def.minRange && dist <= enemy.def.maxRange) threatened.add(tileKey(x, y));
        }
      }
    }
  }
  return threatened;
}

export function tilesWithinManhattan(center, minRange, maxRange) {
  const tiles = [];
  for (let x = Math.max(0, center.x - maxRange); x <= Math.min(BOARD_COLS - 1, center.x + maxRange); x++) {
    for (let y = Math.max(0, center.y - maxRange); y <= Math.min(BOARD_ROWS - 1, center.y + maxRange); y++) {
      const dist = Math.abs(x - center.x) + Math.abs(y - center.y);
      if (dist >= minRange && dist <= maxRange) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Shared constants for Lanterns of the Ninth Ford: board geometry, the dusk
// palette, animation timings and the few balance numbers every module agrees on.

export const BOARD_COLS = 12;
export const BOARD_ROWS = 9;
export const TILE_PX = 72;
export const BOARD_W = BOARD_COLS * TILE_PX;   // 864
export const BOARD_H = BOARD_ROWS * TILE_PX;   // 648
export const BOARD_X = 28;                     // board offset inside the canvas
export const BOARD_Y = 84;
export const CANVAS_W = 920;
export const CANVAS_H = 752;

export const PALETTE = {
  ink: '#171126',
  panel: '#241a3d',
  panelEdge: '#4a3870',
  parchment: '#f3e5c3',
  parchmentDim: '#c9b48a',
  lantern: '#ffb84d',
  lanternBright: '#ffe3a3',
  heroRing: '#ffd27a',
  huskRing: '#7fd4ff',
  moveBlue: 'rgba(74,144,255,0.42)',
  moveEdge: 'rgba(150,200,255,0.95)',
  attackRed: 'rgba(255,72,72,0.34)',
  attackEdge: 'rgba(255,120,110,0.95)',
  aoeOrange: 'rgba(255,140,40,0.40)',
  tollRed: 'rgba(255,40,60,0.34)',
  threatPurple: 'rgba(168,96,255,0.20)',
  good: '#8fe388',
  bad: '#ff8a7a',
};

export const TERRAIN_INFO = {
  '.': { name: 'Ford grass', moveCost: 1, blurb: 'Open ground.' },
  '=': { name: 'Stone causeway', moveCost: 1, blurb: 'Dry stones over the ford.' },
  '~': { name: 'Ford water', moveCost: 2, blurb: 'Cost 2 to enter. Standing here Soaks a unit.' },
  'r': { name: 'Reeds', moveCost: 2, blurb: 'Cost 2. +25% evasion against ranged attacks.' },
  '^': { name: 'High ground', moveCost: 1, blurb: '+1 range, +15% hit, harder to hit from below.' },
  'b': { name: 'Brazier', moveCost: 99, blocks: true, blurb: 'Blocking. Ending a turn beside it burns for 3.' },
  'T': { name: 'Dusk pine', moveCost: 99, blocks: true, blocksSight: true, blurb: 'Blocking. Stops ranged line of sight.' },
  '#': { name: 'River rock', moveCost: 99, blocks: true, blurb: 'Blocking stone.' },
  'S': { name: 'Ford shrine', moveCost: 99, blocks: true, blurb: 'Blocking. Protect it — if it falls, the watch fails.' },
};

export const TIMING = {
  stepMs: 150,          // one tile of movement
  lungeMs: 260,         // melee attack lunge
  projectileMs: 300,    // ranged projectile flight
  pauseMs: 260,         // beat after an action resolves
  enemyThinkMs: 420,    // intent icon shown before an enemy acts
};

export const COMBAT_RULES = {
  baseHit: 85,
  minHit: 30,
  maxHit: 100,
  critMultiplier: 1.5,
  reedsCoverEvasion: 25,
  highGroundHitBonus: 15,
  highGroundEvasion: 10,
  soakedEvasionPenalty: 20,
  soakedShockBonus: 0.5,
  flankCritBonus: 40,
  bulwarkDamageCut: 0.30,
  smokeEvasionBonus: 30,
  burnDamage: 2,
  poisonDamage: 1,
  burningGroundDamage: 3,
  brazierDamage: 3,
  shrineMaxHp: 12,
};

export function clampNumber(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function tileKey(x, y) {
  return x + ',' + y;
}

export function parseTileKey(key) {
  const parts = key.split(',');
  return { x: Number(parts[0]), y: Number(parts[1]) };
}

export function manhattanDistance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isInsideBoard(x, y) {
  return x >= 0 && y >= 0 && x < BOARD_COLS && y < BOARD_ROWS;
}

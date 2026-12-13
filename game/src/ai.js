// Enemy decision-making. Each husk scores every reachable tile against every
// target it could strike from there: expected damage, a kill bonus, shrine
// damage, minus hazard and exposure penalties. Deterministic given the seed.

import { manhattanDistance, tileKey } from './config.js';
import { terrainAt } from './maps.js';
import { expectedDamage, forecastAttack, weaponRangeFor } from './combat.js';
import { findPathTo, hasLineOfSight, tilesInMoveRange, unitAtTile } from './pathfinding.js';
import { isBurningTile, livingHeroes } from './state.js';

function tileDangerScore(state, unit, x, y) {
  let danger = 0;
  if (isBurningTile(state, x, y)) danger += 14;
  const terrain = terrainAt(state.mapDef, x, y);
  if (terrain === '~') danger += 2;                 // soaked: easier to burn
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (terrainAt(state.mapDef, x + dx, y + dy) === 'b') danger += 6;
  }
  // Exposure: heroes who could reach this tile next turn.
  for (const hero of livingHeroes(state)) {
    const reach = hero.def.move + hero.def.maxRange;
    if (Math.abs(hero.x - x) + Math.abs(hero.y - y) <= reach) danger += 1.6;
  }
  if (terrain === 'r') danger -= 2;                 // reeds are good cover
  if (terrain === '^') danger -= 1;
  return danger;
}

function scoreAttackOption(state, enemy, dest, target) {
  const ghost = { ...enemy, x: dest.x, y: dest.y };
  const forecast = forecastAttack(state, ghost, target, { noCounter: false });
  if (!forecast.inRange || !forecast.los) return -Infinity;
  let score = expectedDamage(forecast) * 2.2;
  if (forecast.damageHigh >= target.hp) score += 16;              // likely kill
  if (target.hp <= target.maxHp * 0.35) score += 5;               // finish the wounded
  if (enemy.kind === 'skitter' && target.hp === Math.min(...livingHeroes(state).map((h) => h.hp))) score += 6;
  if (forecast.counter) score -= expectedDamage({ ...forecast.counter, crit: target.def.crit }) * 0.9;
  if (target.statuses.soaked > 0 && enemy.kind === 'spitter') score += 2;
  return score;
}

// Returns { dest, path, action: 'attack'|'heal'|'shrine'|'wait', targetId }.
export function chooseEnemyAction(state, enemy) {
  const rangeMap = tilesInMoveRange(state, enemy);
  const destinations = [];
  for (const node of rangeMap.values()) {
    const occupant = unitAtTile(state, node.x, node.y);
    if (occupant && occupant.id !== enemy.id) continue;
    destinations.push(node);
  }

  // Acolyte: mend the most wounded ally below 60% if it can reach range 2.
  if (enemy.def.heals) {
    const wounded = state.units
      .filter((u) => u.alive && u.faction === 'enemy' && u.id !== enemy.id && u.hp < u.maxHp * 0.6)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      let bestHeal = null;
      for (const dest of destinations) {
        const dist = Math.abs(dest.x - wounded.x) + Math.abs(dest.y - wounded.y);
        if (dist > 2) continue;
        const score = 30 - tileDangerScore(state, enemy, dest.x, dest.y) - dest.cost;
        if (!bestHeal || score > bestHeal.score) bestHeal = { dest, score };
      }
      if (bestHeal) {
        return { dest: bestHeal.dest, path: findPathTo(rangeMap, bestHeal.dest.x, bestHeal.dest.y),
          action: 'heal', targetId: wounded.id };
      }
    }
  }

  let best = null;
  const heroes = livingHeroes(state);
  for (const dest of destinations) {
    const danger = tileDangerScore(state, enemy, dest.x, dest.y);
    for (const hero of heroes) {
      const score = scoreAttackOption(state, enemy, dest, hero) - danger - dest.cost * 0.35;
      if (score > -Infinity && (!best || score > best.score)) {
        best = { dest, score, action: 'attack', targetId: hero.id };
      }
    }
    // Shrine pressure: husks that can reach it will batter it.
    if (state.shrine && state.shrine.hp > 0) {
      const dist = Math.abs(dest.x - state.shrine.x) + Math.abs(dest.y - state.shrine.y);
      const reach = weaponRangeFor(state, enemy);
      if (dist >= reach.min && dist <= reach.max) {
        const score = 8.5 - danger - dest.cost * 0.35 + (enemy.def.isBoss ? 2 : 0);
        if (!best || score > best.score) best = { dest, score, action: 'shrine', targetId: null };
      }
    }
  }
  if (best && best.score > -6) {
    return { dest: best.dest, path: findPathTo(rangeMap, best.dest.x, best.dest.y),
      action: best.action, targetId: best.targetId };
  }

  // Nothing in reach: advance toward the nearest keeper (or the shrine),
  // preferring safe tiles. Seeded tie-break keeps replays deterministic.
  const goals = heroes.map((h) => ({ x: h.x, y: h.y }));
  if (state.shrine) goals.push({ x: state.shrine.x, y: state.shrine.y });
  let bestAdvance = null;
  for (const dest of destinations) {
    const nearest = Math.min(...goals.map((g) => Math.abs(dest.x - g.x) + Math.abs(dest.y - g.y)));
    const score = -nearest * 3 - tileDangerScore(state, enemy, dest.x, dest.y) + state.rng.nextFloat() * 0.01;
    if (!bestAdvance || score > bestAdvance.score) bestAdvance = { dest, score };
  }
  const dest = bestAdvance ? bestAdvance.dest : { x: enemy.x, y: enemy.y, cost: 0 };
  return { dest, path: findPathTo(rangeMap, dest.x, dest.y), action: 'wait', targetId: null };
}

// The boss telegraphs the densest 3x3 of keepers it can see; the blast
// resolves at the start of its next turn, so the player gets a full round.
export function chooseTollZone(state, boss) {
  let best = null;
  for (let cx = 1; cx < 11; cx++) {
    for (let cy = 1; cy < 8; cy++) {
      let heroesInside = 0;
      for (const hero of livingHeroes(state)) {
        if (Math.abs(hero.x - cx) <= 1 && Math.abs(hero.y - cy) <= 1) heroesInside += 1;
      }
      if (state.shrine && Math.abs(state.shrine.x - cx) <= 1 && Math.abs(state.shrine.y - cy) <= 1) heroesInside += 0.6;
      const score = heroesInside * 10 - manhattanDistance(boss, { x: cx, y: cy }) * 0.2;
      if (!best || score > best.score) best = { cx, cy, score, heroesInside };
    }
  }
  return best && best.heroesInside > 0 ? { cx: best.cx, cy: best.cy } : { cx: 5, cy: 4 };
}

export function intentIconFor(unit) {
  if (unit.def.isBoss) return 'bell';
  return unit.def.intent || 'sword';
}

export function describeIntent(unit) {
  if (unit.def.isBoss) return 'will toll the bell';
  if (unit.def.intent === 'cross') return 'will heal a husk';
  if (unit.def.intent === 'bow') return 'will spit poison';
  return 'will attack';
}

export { tileKey };

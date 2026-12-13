// Battle state: campaign progress, per-map setup, the initiative queue and
// win/lose checks. Turn *execution* lives in main.js; this file owns the data.

import { COMBAT_RULES, tileKey } from './config.js';
import { MAP_DEFINITIONS, findShrineTile, terrainAt } from './maps.js';
import { ENEMY_DEFINITIONS, HERO_DEFINITIONS, createUnit, resetUnitSerials } from './units.js';

export function createCampaign(seed) {
  return {
    seed,
    mapIndex: 0,
    boons: [],
    heroHp: {},            // kind -> hp carried between maps
    stats: { rounds: 0, kills: 0, heroesFallen: 0, mapsCleared: 0 },
    secondWindUsed: false,
    unlockedMaps: 1,
  };
}

export function createBattle(campaign, rng) {
  resetUnitSerials();
  const mapDef = MAP_DEFINITIONS[campaign.mapIndex];
  const state = {
    campaign,
    rng,
    mapDef,
    mapIndex: campaign.mapIndex,
    units: [],
    round: 1,
    queue: [],             // unit ids in initiative order, active first
    activeId: null,
    burningTiles: {},      // tileKey -> rounds left
    tollZone: null,        // {cx, cy} telegraphed boss blast, resolves next boss turn
    shrine: null,
    log: [],
    over: null,            // 'victory' | 'defeat'
    defeatReason: '',
    killsThisMap: 0,
  };
  HERO_DEFINITIONS.forEach((def, i) => {
    const spawn = mapDef.heroSpawns[i];
    const hero = createUnit(def, 'hero', spawn.x, spawn.y);
    if (campaign.boons.includes('cloaks')) hero.maxHp += 5;
    const carried = campaign.heroHp[def.kind];
    hero.hp = carried === undefined ? hero.maxHp : Math.max(1, Math.min(hero.maxHp, carried));
    state.units.push(hero);
  });
  for (const spawn of mapDef.enemySpawns) {
    const enemy = createUnit(ENEMY_DEFINITIONS[spawn.kind], 'enemy', spawn.x, spawn.y);
    state.units.push(enemy);
  }
  if (mapDef.shrine) {
    const tile = findShrineTile(mapDef);
    state.shrine = { x: tile.x, y: tile.y, hp: COMBAT_RULES.shrineMaxHp, maxHp: COMBAT_RULES.shrineMaxHp };
  }
  addLogLine(state, mapDef.intro, 'story');
  addLogLine(state, 'Objective: ' + mapDef.objective, 'story');
  buildInitiativeQueue(state);
  return state;
}

// Individual initiative: fastest first; keepers win ties so the player
// usually opens, then spawn order for full determinism.
export function buildInitiativeQueue(state) {
  const living = state.units.filter((u) => u.alive);
  living.sort((a, b) => {
    if (b.def.speed !== a.def.speed) return b.def.speed - a.def.speed;
    if (a.faction !== b.faction) return a.faction === 'hero' ? -1 : 1;
    return a.id < b.id ? -1 : 1;
  });
  state.queue = living.map((u) => u.id);
  state.activeId = state.queue[0] || null;
}

export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}

export function activeUnit(state) {
  return unitById(state, state.activeId);
}

export function livingHeroes(state) {
  return state.units.filter((u) => u.alive && u.faction === 'hero');
}

export function livingEnemies(state) {
  return state.units.filter((u) => u.alive && u.faction === 'enemy');
}

// Remove the finished unit; when the queue empties a new round begins and
// round-based effects (burning ground, auras) tick down.
export function advanceInitiativeQueue(state) {
  state.queue = state.queue.filter((id) => {
    const unit = unitById(state, id);
    return unit && unit.alive;
  });
  if (state.queue.length && state.queue[0] === state.activeId) state.queue.shift();
  state.queue = state.queue.filter((id) => {
    const unit = unitById(state, id);
    return unit && unit.alive;
  });
  if (!state.queue.length) {
    state.round += 1;
    state.campaign.stats.rounds += 1;
    for (const key of Object.keys(state.burningTiles)) {
      state.burningTiles[key] -= 1;
      if (state.burningTiles[key] <= 0) delete state.burningTiles[key];
    }
    buildInitiativeQueue(state);
    addLogLine(state, '— Round ' + state.round + ' —', 'round');
  } else {
    state.activeId = state.queue[0];
  }
  return activeUnit(state);
}

export function addLogLine(state, text, tone) {
  state.log.push({ text, tone: tone || 'info' });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function checkBattleEnd(state) {
  if (state.over) return state.over;
  const boss = state.units.find((u) => u.def.isBoss);
  if (state.shrine && state.shrine.hp <= 0) {
    state.over = 'defeat';
    state.defeatReason = 'The ford shrine went dark.';
  } else if (livingHeroes(state).length === 0) {
    state.over = 'defeat';
    state.defeatReason = 'Every lantern-keeper has fallen.';
  } else if (boss && !boss.alive) {
    state.over = 'victory';
  } else if (!boss && livingEnemies(state).length === 0) {
    state.over = 'victory';
  }
  return state.over;
}

export function isBurningTile(state, x, y) {
  return (state.burningTiles[tileKey(x, y)] || 0) > 0;
}

export function terrainNameAt(state, x, y) {
  return terrainAt(state.mapDef, x, y);
}

export function saveHeroHpToCampaign(state) {
  for (const hero of state.units) {
    if (hero.faction === 'hero') state.campaign.heroHp[hero.kind] = hero.alive ? hero.hp : 1;
  }
}

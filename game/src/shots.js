// Deterministic staged states for ?shot=battle|ability|boon|victory.
// Each stage builds a real battle with the real rules, then places units
// mid-fight so screenshots show the game as it actually plays.

import { applyStatus, igniteOilPatch } from './combat.js';
import { addLogLine, createBattle } from './state.js';

function place(state, kind, x, y, hp) {
  const unit = state.units.find((u) => u.kind === kind);
  if (!unit) return null;
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function placeEnemy(state, kind, occurrence, x, y, hp) {
  const matches = state.units.filter((u) => u.kind === kind);
  const unit = matches[occurrence] || matches[0];
  if (!unit) return null;
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
  return unit;
}

function setQueueFront(state, unit) {
  state.queue = [unit.id, ...state.queue.filter((id) => id !== unit.id)];
  state.activeId = unit.id;
}

// Cover: Map 2 mid-battle, Archer on high ground with move + attack overlays
// and a forecast open on a spitter in the reeds.
export function stageBattleShot(campaign, rng) {
  campaign.mapIndex = 1;
  const state = createBattle(campaign, rng);
  state.round = 3;
  state.log = [];
  const archer = place(state, 'archer', 2, 1, 18);       // high ground
  place(state, 'warden', 4, 4, 27);
  place(state, 'pyre', 3, 6, 21);
  place(state, 'tidecaller', 4, 6, 21);
  place(state, 'scout', 5, 3, 16);
  placeEnemy(state, 'husk', 0, 6, 3, 14);
  placeEnemy(state, 'husk', 1, 7, 5, 20);
  placeEnemy(state, 'husk', 2, 8, 4, 9);
  placeEnemy(state, 'skitter', 0, 6, 6, 12);
  placeEnemy(state, 'skitter', 1, 7, 1, 8);
  const spitter = placeEnemy(state, 'spitter', 0, 5, 2, 13); // in the reeds
  placeEnemy(state, 'spitter', 1, 9, 6, 13);
  placeEnemy(state, 'acolyte', 0, 10, 4, 15);
  const husk = state.units.find((u) => u.kind === 'husk');
  applyStatus(husk, 'soaked', 2);
  setQueueFront(state, archer);
  addLogLine(state, 'Tidecaller soaks the lead Husk — burn it next!', 'good');
  addLogLine(state, 'Spitter poisons the Scout from the reeds.', 'bad');
  addLogLine(state, 'Archer takes the high ground. Forecast ready.', 'story');
  return { state, view: { mode: 'move', hover: { x: spitter.x, y: spitter.y }, forecastTargetId: spitter.id } };
}

// Ability/combo: Pyre Adept splashing two husks standing in burning oil,
// a Soaked husk beside the Tidecaller.
export function stageAbilityShot(campaign, rng) {
  campaign.mapIndex = 0;
  const state = createBattle(campaign, rng);
  state.round = 4;
  state.log = [];
  const pyre = place(state, 'pyre', 4, 4, 17);
  place(state, 'warden', 3, 3, 30);
  place(state, 'archer', 1, 2, 22);
  place(state, 'tidecaller', 5, 6, 24);
  place(state, 'scout', 5, 3, 19);
  const huskA = placeEnemy(state, 'husk', 0, 7, 4, 16);
  placeEnemy(state, 'husk', 1, 7, 5, 12);
  const huskC = placeEnemy(state, 'husk', 2, 6, 6, 18);
  placeEnemy(state, 'husk', 3, 10, 6, 20);
  placeEnemy(state, 'skitter', 0, 8, 6, 12);
  placeEnemy(state, 'skitter', 1, 9, 1, 12);
  igniteOilPatch(state, 7, 4);
  applyStatus(huskA, 'burn', 2);
  applyStatus(huskC, 'soaked', 2);
  setQueueFront(state, pyre);
  addLogLine(state, 'Oil Flask lit — two husks stand in the flames!', 'good');
  addLogLine(state, 'Tidecaller Soaks the third Husk (+50% fire dmg).', 'story');
  addLogLine(state, 'Pyre Adept lines up the splash…', 'info');
  return { state, view: { mode: 'attack', hover: { x: huskA.x, y: huskA.y }, forecastTargetId: huskA.id, aoeCenter: { x: huskA.x, y: huskA.y } } };
}

// Boon choice after Map 1: roster with wounds, three cards.
export function stageBoonShot(campaign, rng) {
  campaign.mapIndex = 0;
  campaign.stats.kills = 6;
  const state = createBattle(campaign, rng);
  const wounds = { warden: 23, archer: 16, pyre: 22, tidecaller: 15, scout: 10 };
  for (const hero of state.units) {
    if (hero.faction === 'hero') hero.hp = wounds[hero.kind] || hero.hp;
  }
  state.over = 'victory';
  return { state, view: { screen: 'boon' } };
}

// Boss toll telegraph on Map 3: red-hatched 3x3, heroes repositioning.
export function stageVictoryShot(campaign, rng) {
  campaign.mapIndex = 2;
  campaign.boons = ['bright', 'swift'];
  const state = createBattle(campaign, rng);
  state.round = 5;
  state.log = [];
  const warden = place(state, 'warden', 6, 4, 24);
  place(state, 'archer', 2, 1, 18);
  place(state, 'pyre', 4, 6, 15);
  place(state, 'tidecaller', 5, 3, 20);
  place(state, 'scout', 7, 4, 14);
  const boss = placeEnemy(state, 'bellwarden', 0, 8, 4, 41);
  boss.bossTurns = 1;
  placeEnemy(state, 'husk', 0, 8, 3, 11);
  placeEnemy(state, 'husk', 1, 8, 5, 17);
  placeEnemy(state, 'skitter', 0, 7, 6, 12);
  placeEnemy(state, 'skitter', 1, 9, 7, 7);
  placeEnemy(state, 'spitter', 0, 10, 2, 13);
  placeEnemy(state, 'acolyte', 0, 10, 6, 15);
  state.tollZone = { cx: 6, cy: 4 };
  setQueueFront(state, warden);
  addLogLine(state, '🔔 The Bell Warden tolls next turn — clear the red zone!', 'bad');
  addLogLine(state, 'Scout flanks the Warden: +40% crit ready.', 'good');
  addLogLine(state, 'Shrine holds at 12 HP. Finish the Bell!', 'story');
  return { state, view: { mode: 'move', hover: { x: boss.x, y: boss.y }, forecastTargetId: boss.id } };
}

export function stageShotByName(name, campaign, rng) {
  if (name === 'battle') return stageBattleShot(campaign, rng);
  if (name === 'ability') return stageAbilityShot(campaign, rng);
  if (name === 'boon') return stageBoonShot(campaign, rng);
  if (name === 'victory') return stageVictoryShot(campaign, rng);
  return null;
}

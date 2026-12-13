// Boot and orchestration: screen state machine (title / battle / boon / end),
// hero turn flow, animated enemy turns, boon draft and campaign progression.

import { BOARD_COLS, BOARD_ROWS, TIMING, manhattanDistance, tileKey } from './config.js';
import { createSeededRng, readSeedFromUrl } from './rng.js';
import { MAP_DEFINITIONS, terrainAt } from './maps.js';
import { BOON_DEFINITIONS, abilityById } from './units.js';
import {
  activeUnit, addLogLine, advanceInitiativeQueue, checkBattleEnd, createBattle,
  createCampaign, livingEnemies, saveHeroHpToCampaign, unitById,
} from './state.js';
import {
  findPathTo, hasLineOfSight, isTileBlocked, enemyThreatTiles, tilesInMoveRange,
  tilesWithinManhattan, unitAtTile,
} from './pathfinding.js';
import {
  applyDamageToUnit, applyStatus, forecastAttack, igniteOilPatch, pushUnitAway,
  resolveAttack, tickGroundHazardsAtTurnEnd, tickStatusesAtTurnStart, weaponRangeFor,
} from './combat.js';
import { chooseEnemyAction, chooseTollZone } from './ai.js';
import { drawBattleBoard, drawTitleScene } from './render.js';
import {
  addScreenShake, createEffectsLayer, launchProjectile, spawnFloatingText,
  spawnHealSparkles, spawnMotes, spawnShockwaveRing, updateEffects,
} from './effects.js';
import { ensureAudioStarted, isMuted, setMuted, sound } from './audio.js';
import { attachBoardInput } from './input.js';
import {
  boonOverlayHtml, endOverlayHtml, helpOverlayHtml, hideOverlay, renderSidePanel,
  showOverlay, titleOverlayHtml,
} from './ui.js';
import { stageShotByName } from './shots.js';

const canvas = document.getElementById('board');
const panelEl = document.getElementById('panel');
const overlayEl = document.getElementById('overlay');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = readSeedFromUrl(window.location.search);
const shotName = params.get('shot');
const shotMode = !!shotName;

let campaign = createCampaign(seed);
let state = null;
let screen = 'title';
let fx = createEffectsLayer();
let busy = false;
let skipAnimations = false;
let boonChoices = [];
let mapStartSnapshot = null;
let restartArmedAt = 0;
let inspectCycleIndex = 0;

const view = {
  mode: 'move', hover: null, cursor: null, showThreat: false,
  inspectedUnit: null, forecast: null, canUndoMove: false, muted: false,
  still: shotMode, showIntents: true,
};
let undoSnapshot = null;
let cachedMoveTiles = null;
let cachedThreatTiles = null;

// ---- tiny tween engine (click during animation to skip) ------------------
const activeTweens = [];
function tween(durationMs, onUpdate) {
  return new Promise((resolve) => {
    activeTweens.push({ start: performance.now(), duration: durationMs, onUpdate, resolve });
  });
}
function stepTweens(now) {
  for (let i = activeTweens.length - 1; i >= 0; i--) {
    const item = activeTweens[i];
    let t = item.duration <= 0 ? 1 : (now - item.start) / item.duration;
    if (skipAnimations) t = 1;
    item.onUpdate(Math.min(1, t));
    if (t >= 1) {
      activeTweens.splice(i, 1);
      item.resolve();
    }
  }
  if (!activeTweens.length) skipAnimations = false;
}
function waitMs(ms) {
  return tween(shotMode ? 0 : ms, () => {});
}

// ---- view model -----------------------------------------------------------
function heroToAct() {
  const unit = state && activeUnit(state);
  return unit && unit.faction === 'hero' && unit.alive && !state.over ? unit : null;
}

function refreshMoveCache() {
  const hero = heroToAct();
  cachedMoveTiles = hero && !hero.hasMoved && view.mode === 'move'
    ? tilesInMoveRange(state, hero) : null;
  cachedThreatTiles = view.showThreat ? enemyThreatTiles(state) : null;
}

function currentForecast() {
  const hero = heroToAct();
  if (!hero || !view.hover) return null;
  const target = unitAtTile(state, view.hover.x, view.hover.y);
  if (!target || target.faction !== 'enemy') return null;
  if (!['move', 'attack', 'pin', 'surge'].includes(view.mode)) return null;
  return forecastAttack(state, hero, target, { pin: view.mode === 'pin' });
}

function boardView() {
  const hero = heroToAct();
  let attackTiles = null;
  let aoeTiles = null;
  let pathPreview = null;
  if (hero && !busy && (view.mode === 'move' || view.mode === 'attack' || view.mode === 'pin' || view.mode === 'surge')) {
    const range = weaponRangeFor(state, hero);
    attackTiles = tilesWithinManhattan(hero, range.min, range.max)
      .filter((tile) => !isTileBlocked(state, tile.x, tile.y));
  }
  if (hero && view.mode === 'oil' && view.hover) {
    aoeTiles = [];
    for (let x = view.hover.x - 1; x <= view.hover.x + 1; x++) {
      for (let y = view.hover.y - 1; y <= view.hover.y + 1; y++) {
        if (x >= 0 && y >= 0 && x < BOARD_COLS && y < BOARD_ROWS) aoeTiles.push({ x, y });
      }
    }
  }
  const forecast = currentForecast();
  if (hero && hero.def.splash && forecast && forecast.inRange) {
    const t = forecast.target;
    aoeTiles = [{ x: t.x, y: t.y }, { x: t.x + 1, y: t.y }, { x: t.x - 1, y: t.y },
      { x: t.x, y: t.y + 1 }, { x: t.x, y: t.y - 1 }]
      .filter((tile) => tile.x >= 0 && tile.y >= 0 && tile.x < BOARD_COLS && tile.y < BOARD_ROWS);
  }
  if (hero && cachedMoveTiles && view.hover && view.mode === 'move') {
    pathPreview = findPathTo(cachedMoveTiles, view.hover.x, view.hover.y);
  }
  return {
    moveTiles: busy ? null : cachedMoveTiles,
    attackTiles: busy ? null : attackTiles,
    aoeTiles,
    threatTiles: cachedThreatTiles,
    hover: view.hover,
    cursor: view.cursor,
    pathPreview,
    targetId: forecast ? forecast.target.id : null,
    still: view.still,
    showIntents: true,
  };
}

function refreshPanel() {
  if (!state) return;
  view.forecast = currentForecast();
  view.muted = isMuted();
  renderSidePanel(panelEl, state, view);
}

function refreshAll() {
  refreshMoveCache();
  refreshPanel();
}

// ---- animation helpers ----------------------------------------------------
async function animateMoveAlongPath(unit, path) {
  if (!path || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    sound.step();
    await tween(TIMING.stepMs, (t) => {
      unit.drawX = from.x + (to.x - from.x) * t;
      unit.drawY = from.y + (to.y - from.y) * t;
    });
    unit.x = to.x; unit.y = to.y;
    unit.drawX = to.x; unit.drawY = to.y;
  }
}

function projectileKindFor(unit) {
  return { archer: 'arrow', pyre: 'ember', spitter: 'bile', tidecaller: 'wave', acolyte: 'wave' }[unit.kind] || null;
}

async function animateAttack(attacker, target, result) {
  const kind = projectileKindFor(attacker);
  const distance = manhattanDistance(attacker, target);
  if (kind && distance >= 2) {
    if (attacker.kind === 'archer') sound.bow();
    else if (attacker.kind === 'pyre') sound.ember();
    else sound.wave();
    launchProjectile(fx, attacker, target, kind);
    await waitMs(TIMING.projectileMs);
  } else {
    const homeX = attacker.drawX, homeY = attacker.drawY;
    const towardX = homeX + Math.sign(target.x - attacker.x) * 0.38;
    const towardY = homeY + Math.sign(target.y - attacker.y) * 0.38;
    await tween(TIMING.lungeMs / 2, (t) => {
      attacker.drawX = homeX + (towardX - homeX) * t;
      attacker.drawY = homeY + (towardY - homeY) * t;
    });
    await tween(TIMING.lungeMs / 2, (t) => {
      attacker.drawX = towardX + (homeX - towardX) * t;
      attacker.drawY = towardY + (homeY - towardY) * t;
    });
    attacker.drawX = homeX; attacker.drawY = homeY;
  }
  presentCombatEvents(result.events);
  await waitMs(TIMING.pauseMs);
}

function presentCombatEvents(events) {
  for (const event of events) {
    if (event.type === 'hit') {
      spawnFloatingText(fx, event.target.x, event.target.y,
        (event.crit ? 'CRIT ' : '') + '-' + event.damage, event.crit ? '#ffb84d' : '#ff8a7a', event.crit);
      if (event.crit) sound.crit(); else sound.hit();
      spawnMotes(fx, event.target.x, event.target.y, '#ffb84d', 8);
    } else if (event.type === 'miss') {
      spawnFloatingText(fx, event.target.x, event.target.y, 'MISS', '#a8e6ff', false);
      sound.miss();
    } else if (event.type === 'splash' || event.type === 'dot') {
      spawnFloatingText(fx, event.target.x, event.target.y, '-' + event.damage, '#ffab6a', false);
    } else if (event.type === 'status') {
      const labels = { burn: 'BURNING', poison: 'POISONED', soaked: 'SOAKED', pinned: 'PINNED' };
      const colors = { burn: '#ff7a3c', poison: '#9be15d', soaked: '#5fc8ff', pinned: '#ffd27a' };
      spawnFloatingText(fx, event.target.x, event.target.y, labels[event.status] || event.status, colors[event.status] || '#fff', false);
    }
    if (event.died && event.target) {
      spawnMotes(fx, event.target.x, event.target.y,
        event.target.faction === 'hero' ? '#ffd27a' : '#a8e6ff', 26);
      sound.death();
    }
  }
}

// ---- turn flow --------------------------------------------------------------
async function beginTurn(unit) {
  if (!unit || state.over) return;
  unit.hasMoved = false;
  unit.hasActed = false;
  view.mode = 'move';
  view.canUndoMove = false;
  undoSnapshot = null;
  view.inspectedUnit = null;
  if (unit.kind === 'warden') unit.bulwarkUntilRound = -1;
  if (unit.kind === 'scout') {
    for (const ally of state.units) if (ally.faction === 'hero') ally.smokeUntilRound = -1;
  }
  const events = tickStatusesAtTurnStart(state, unit);
  if (events.length) presentCombatEvents(events);
  refreshAll();
  if (!unit.alive || checkBattleEnd(state)) {
    await finishBattleIfOver();
    if (!state.over) await endTurn(unit);
    return;
  }
  if (unit.faction === 'enemy' && !shotMode) {
    busy = true;
    refreshAll();
    await runEnemyTurn(unit);
    busy = false;
    if (!state.over) await endTurn(unit);
    else await finishBattleIfOver();
  } else {
    view.cursor = { x: unit.x, y: unit.y };
    refreshAll();
  }
}

async function endTurn(unit) {
  if (unit && unit.alive) {
    const events = tickGroundHazardsAtTurnEnd(state, unit);
    if (events.length) {
      presentCombatEvents(events);
      await waitMs(320);
    }
    if (unit.statuses.pinned > 0) unit.statuses.pinned -= 1;
  }
  if (await finishBattleIfOver()) return;
  const next = advanceInitiativeQueue(state);
  refreshAll();
  if (next) await beginTurn(next);
}

async function finishBattleIfOver() {
  checkBattleEnd(state);
  if (!state.over) return false;
  busy = false;
  if (state.over === 'victory') {
    sound.victory();
    campaign.stats.mapsCleared += 1;
    campaign.unlockedMaps = Math.max(campaign.unlockedMaps, Math.min(3, campaign.mapIndex + 2));
    saveHeroHpToCampaign(state);
    if (campaign.mapIndex >= 2) {
      screen = 'end';
      showOverlay(overlayEl, endOverlayHtml(state, true));
    } else {
      // Rest: recover half of missing HP, then draft a boon.
      for (const hero of state.units) {
        if (hero.faction === 'hero' && hero.alive) {
          hero.hp += Math.ceil((hero.maxHp - hero.hp) / 2);
          campaign.heroHp[hero.kind] = hero.hp;
        }
      }
      const pool = BOON_DEFINITIONS.filter((b) => !campaign.boons.includes(b.id));
      boonChoices = state.rng.shuffle(pool.length >= 3 ? pool : BOON_DEFINITIONS).slice(0, 3);
      screen = 'boon';
      showOverlay(overlayEl, boonOverlayHtml(state, boonChoices, MAP_DEFINITIONS[campaign.mapIndex + 1].name));
    }
  } else {
    sound.defeat();
    screen = 'end';
    showOverlay(overlayEl, endOverlayHtml(state, false));
  }
  refreshAll();
  return true;
}

async function runEnemyTurn(enemy) {
  // Watchdog: an enemy turn must always terminate.
  const deadline = Date.now() + 9000;
  await waitMs(TIMING.enemyThinkMs);
  if (Date.now() > deadline || !enemy.alive || state.over) return;

  if (enemy.def.isBoss) {
    enemy.bossTurns += 1;
    if (state.tollZone) {
      await resolveBellToll(enemy);
      if (state.over || !enemy.alive) return;
    } else if (enemy.bossTurns % 3 === 2) {
      state.tollZone = chooseTollZone(state, enemy);
      addLogLine(state, '🔔 The Bell Warden tolls next turn — clear the red zone!', 'bad');
      sound.tollWarn();
      refreshAll();
      await waitMs(520);
    }
  }

  const plan = chooseEnemyAction(state, enemy);
  if (plan.path && plan.path.length > 1) {
    await animateMoveAlongPath(enemy, plan.path);
    if (terrainAt(state.mapDef, enemy.x, enemy.y) === '~') applyStatus(enemy, 'soaked', 1);
  }
  if (!enemy.alive || state.over) return;

  if (plan.action === 'attack') {
    const target = unitById(state, plan.targetId);
    if (target && target.alive) {
      const result = resolveAttack(state, enemy, target, {});
      await animateAttack(enemy, target, result);
    }
  } else if (plan.action === 'heal') {
    const target = unitById(state, plan.targetId);
    if (target && target.alive) {
      const healed = Math.min(enemy.def.heals, target.maxHp - target.hp);
      target.hp += healed;
      addLogLine(state, enemy.name + ' mends ' + target.name + ' for ' + healed + ' HP.', 'bad');
      spawnHealSparkles(fx, target.x, target.y);
      spawnFloatingText(fx, target.x, target.y, '+' + healed, '#a7f3c0', false);
      sound.heal();
      await waitMs(520);
    }
  } else if (plan.action === 'shrine' && state.shrine) {
    const damage = state.rng.nextInt(enemy.def.damageLow, enemy.def.damageHigh);
    state.shrine.hp -= damage;
    addLogLine(state, enemy.name + ' batters the shrine for ' + damage + '! (' + Math.max(0, state.shrine.hp) + ' HP left)', 'bad');
    spawnFloatingText(fx, state.shrine.x, state.shrine.y, '-' + damage, '#ffd27a', true);
    spawnMotes(fx, state.shrine.x, state.shrine.y, '#ffd27a', 16);
    addScreenShake(fx, 5);
    sound.hit();
    checkBattleEnd(state);
    await waitMs(520);
  } else {
    addLogLine(state, enemy.name + ' advances through the ford.', 'info');
    await waitMs(240);
  }
  refreshAll();
}

async function resolveBellToll(boss) {
  const zone = state.tollZone;
  state.tollZone = null;
  addLogLine(state, '🔔 THE BELL TOLLS!', 'bad');
  sound.bell();
  addScreenShake(fx, 13);
  spawnShockwaveRing(fx, zone.cx, zone.cy, '#a8e6ff');
  spawnMotes(fx, zone.cx, zone.cy, '#a8e6ff', 34);
  for (const unit of state.units.slice()) {
    if (!unit.alive || unit.id === boss.id) continue;
    if (Math.abs(unit.x - zone.cx) <= 1 && Math.abs(unit.y - zone.cy) <= 1) {
      const report = applyDamageToUnit(state, unit, 9, 'the bell toll');
      spawnFloatingText(fx, unit.x, unit.y, '-9', '#a8e6ff', true);
      if (report.died) spawnMotes(fx, unit.x, unit.y, '#ffd27a', 24);
      else pushUnitAway(state, unit, zone.cx, zone.cy, 1);
      unit.drawX = unit.x; unit.drawY = unit.y;
    }
  }
  if (state.shrine && Math.abs(state.shrine.x - zone.cx) <= 1 && Math.abs(state.shrine.y - zone.cy) <= 1) {
    state.shrine.hp -= 4;
    addLogLine(state, 'The toll cracks the shrine for 4!', 'bad');
    spawnFloatingText(fx, state.shrine.x, state.shrine.y, '-4', '#ffd27a', true);
  }
  checkBattleEnd(state);
  refreshAll();
  await waitMs(760);
}

// ---- hero actions -------------------------------------------------------------
async function heroMoveTo(hero, tile) {
  const path = findPathTo(cachedMoveTiles, tile.x, tile.y);
  if (!path) return;
  undoSnapshot = { x: hero.x, y: hero.y };
  busy = true;
  refreshAll();
  await animateMoveAlongPath(hero, path);
  hero.hasMoved = true;
  view.canUndoMove = true;
  if (terrainAt(state.mapDef, hero.x, hero.y) === '~') {
    applyStatus(hero, 'soaked', 1);
    addLogLine(state, hero.name + ' wades the ford and is Soaked.', 'info');
  }
  view.mode = 'attack';
  busy = false;
  refreshAll();
}

async function heroAttack(hero, target, options) {
  busy = true;
  view.canUndoMove = false;
  refreshAll();
  const result = resolveAttack(state, hero, target, options || {});
  await animateAttack(hero, target, result);
  hero.hasActed = true;
  busy = false;
  refreshAll();
  await endTurn(hero);
}

async function castSelfAbility(hero, ability) {
  busy = true;
  view.canUndoMove = false;
  hero.cooldowns[ability.id] = ability.cooldown;
  if (ability.id === 'bulwark') {
    hero.bulwarkUntilRound = state.round + 1;
    addLogLine(state, hero.name + ' raises Bulwark — adjacent allies take 30% less damage.', 'good');
    spawnShockwaveRing(fx, hero.x, hero.y, '#2ec4b6');
    sound.select();
  } else if (ability.id === 'smoke') {
    for (const ally of state.units) {
      if (ally.alive && ally.faction === 'hero' && manhattanDistance(ally, hero) <= 1) {
        ally.smokeUntilRound = state.round + 1;
        spawnMotes(fx, ally.x, ally.y, '#b388ff', 12);
      }
    }
    addLogLine(state, hero.name + ' veils herself and nearby allies in smoke (+30% evasion).', 'good');
    sound.wave();
  }
  hero.hasActed = true;
  refreshAll();
  await waitMs(420);
  busy = false;
  await endTurn(hero);
}

async function castTileAbility(hero, ability, tile) {
  busy = true;
  view.canUndoMove = false;
  hero.cooldowns[ability.id] = ability.cooldown;
  if (ability.id === 'oil') {
    const lit = igniteOilPatch(state, tile.x, tile.y);
    addLogLine(state, hero.name + ' hurls an Oil Flask — ' + lit.length + ' tiles burn for 2 turns!', 'good');
    sound.ember();
    spawnMotes(fx, tile.x, tile.y, '#ff7a3c', 30);
    for (const unit of state.units.slice()) {
      if (unit.alive && lit.some((t) => t.x === unit.x && t.y === unit.y)) {
        const report = applyDamageToUnit(state, unit, 3, 'burning oil');
        spawnFloatingText(fx, unit.x, unit.y, '-3', '#ffab6a', false);
        if (unit.alive) applyStatus(unit, 'burn', 2);
        if (report.died) spawnMotes(fx, unit.x, unit.y, '#a8e6ff', 22);
      }
    }
  }
  hero.hasActed = true;
  refreshAll();
  await waitMs(480);
  busy = false;
  await endTurn(hero);
}

async function castAllyAbility(hero, ability, ally) {
  busy = true;
  view.canUndoMove = false;
  hero.cooldowns[ability.id] = ability.cooldown;
  if (ability.id === 'mend') {
    const healed = Math.min(9, ally.maxHp - ally.hp);
    ally.hp += healed;
    addLogLine(state, hero.name + ' mends ' + ally.name + ' for ' + healed + ' HP.', 'good');
    spawnHealSparkles(fx, ally.x, ally.y);
    spawnFloatingText(fx, ally.x, ally.y, '+' + healed, '#a7f3c0', true);
    sound.heal();
  }
  hero.hasActed = true;
  refreshAll();
  await waitMs(480);
  busy = false;
  await endTurn(hero);
}

async function castSurge(hero, ability, target) {
  busy = true;
  view.canUndoMove = false;
  hero.cooldowns[ability.id] = ability.cooldown;
  addLogLine(state, hero.name + ' calls a Surge against ' + target.name + '!', 'good');
  sound.wave();
  launchProjectile(fx, hero, target, 'wave');
  await waitMs(TIMING.projectileMs);
  const fromX = hero.x, fromY = hero.y;
  const homeDrawX = target.drawX, homeDrawY = target.drawY;
  pushUnitAway(state, target, fromX, fromY, 2);
  applyStatus(target, 'soaked', 2);
  await tween(320, (t) => {
    target.drawX = homeDrawX + (target.x - homeDrawX) * t;
    target.drawY = homeDrawY + (target.y - homeDrawY) * t;
  });
  target.drawX = target.x; target.drawY = target.y;
  spawnMotes(fx, target.x, target.y, '#7fe8ff', 18);
  hero.hasActed = true;
  refreshAll();
  await waitMs(300);
  busy = false;
  await endTurn(hero);
}

function armAbilityMode(hero, ability) {
  if (hero.hasActed || (hero.cooldowns[ability.id] || 0) > 0) return;
  ensureAudioStarted();
  if (ability.target === 'self') {
    castSelfAbility(hero, ability);
    return;
  }
  view.mode = ability.id;
  sound.select();
  refreshAll();
}

function onClickTile(tile) {
  ensureAudioStarted();
  if (busy) { skipAnimations = true; return; }
  if (screen !== 'battle' || shotMode) return;
  const hero = heroToAct();
  const clicked = unitAtTile(state, tile.x, tile.y);
  if (!hero) {
    view.inspectedUnit = clicked;
    refreshPanel();
    return;
  }
  view.cursor = tile;
  const ability = abilityById(hero, view.mode);

  if (ability && ability.target === 'tile') {
    if (manhattanDistance(hero, tile) <= (ability.range || 3) && !isTileBlocked(state, tile.x, tile.y)) {
      castTileAbility(hero, ability, tile);
    } else {
      addLogLine(state, ability.name + ' needs an open tile within range ' + (ability.range || 3) + '.', 'miss');
      refreshAll();
    }
    return;
  }
  if (ability && ability.target === 'ally') {
    if (clicked && clicked.faction === 'hero' && manhattanDistance(hero, clicked) <= (ability.range || 3)) {
      castAllyAbility(hero, ability, clicked);
    } else {
      addLogLine(state, ability.name + ' needs an ally within range ' + (ability.range || 3) + '.', 'miss');
      refreshAll();
    }
    return;
  }
  if (clicked && clicked.faction === 'enemy' && !hero.hasActed) {
    const forecast = forecastAttack(state, hero, clicked, { pin: view.mode === 'pin' });
    view.hover = tile;
    view.inspectedUnit = clicked;
    if (view.mode === 'surge') {
      if (manhattanDistance(hero, clicked) <= 2 && hasLineOfSight(state, hero, clicked)) {
        castSurge(hero, abilityById(hero, 'surge'), clicked);
      } else {
        addLogLine(state, 'Surge needs an enemy within range 2.', 'miss');
        refreshAll();
      }
      return;
    }
    if (forecast.inRange && forecast.los) {
      if (view.mode === 'pin') hero.cooldowns.pin = abilityById(hero, 'pin').cooldown;
      heroAttack(hero, clicked, { pin: view.mode === 'pin' });
    } else {
      addLogLine(state, 'Cannot strike: ' + forecast.blockedReason + '.', 'miss');
      sound.select();
      refreshAll();
    }
    return;
  }
  if (view.mode === 'move' && !hero.hasMoved && cachedMoveTiles) {
    const node = cachedMoveTiles.get(tileKey(tile.x, tile.y));
    if (node && node.cost > 0 && !clicked) {
      heroMoveTo(hero, tile);
      return;
    }
  }
  view.inspectedUnit = clicked;
  sound.select();
  refreshPanel();
}

function onHoverTile(tile) {
  const changed = JSON.stringify(tile) !== JSON.stringify(view.hover);
  view.hover = tile;
  if (tile) view.cursor = tile;
  if (changed && screen === 'battle') refreshPanel();
}

function onCancel() {
  if (screen === 'battle' && view.mode !== 'move') {
    view.mode = heroToAct() && heroToAct().hasMoved ? 'attack' : 'move';
    refreshAll();
  }
}

function onKey(key) {
  ensureAudioStarted();
  const lower = key.toLowerCase();
  if (lower === 'm') { setMuted(!isMuted()); refreshPanel(); return; }
  if (key === 'Escape') {
    if (overlayEl.classList.contains('visible') && screen === 'battle') hideOverlay(overlayEl);
    else if (screen === 'battle' && view.mode !== 'move') onCancel();
    else if (screen === 'battle') showOverlay(overlayEl, helpOverlayHtml());
    return;
  }
  if (screen !== 'battle' || busy || shotMode) return;
  const hero = heroToAct();
  const cursor = view.cursor || (hero ? { x: hero.x, y: hero.y } : { x: 0, y: 0 });
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (key.startsWith('Arrow') || ['w', 'a', 's', 'd'].includes(lower)) {
    const delta = moves[lower] || moves[key.toLowerCase()];
    if (delta) {
      view.cursor = {
        x: Math.max(0, Math.min(BOARD_COLS - 1, cursor.x + delta[0])),
        y: Math.max(0, Math.min(BOARD_ROWS - 1, cursor.y + delta[1])),
      };
      view.hover = view.cursor;
      refreshPanel();
    }
    return;
  }
  if (key === 'Enter' || key === ' ') { onClickTile(view.cursor || cursor); return; }
  if (!hero) return;
  if (lower === 'e') { endTurn(hero); return; }
  if (lower === 't') { view.showThreat = !view.showThreat; refreshAll(); return; }
  if (lower === 'u') { undoMove(hero); return; }
  if (lower === 'r') {
    if (Date.now() - restartArmedAt < 3000) {
      restartArmedAt = 0;
      retryCurrentMap();
    } else {
      restartArmedAt = Date.now();
      addLogLine(state, 'Press R again to restart this map.', 'story');
      refreshPanel();
    }
    return;
  }
  if (key === 'Tab') {
    const heroes = state.units.filter((u) => u.alive && u.faction === 'hero');
    inspectCycleIndex = (inspectCycleIndex + 1) % heroes.length;
    view.inspectedUnit = heroes[inspectCycleIndex];
    view.cursor = { x: view.inspectedUnit.x, y: view.inspectedUnit.y };
    view.hover = view.cursor;
    refreshPanel();
    return;
  }
  const abilityIndex = Number(key) - 1;
  if (abilityIndex >= 0 && hero.def.abilities && hero.def.abilities[abilityIndex]) {
    armAbilityMode(hero, hero.def.abilities[abilityIndex]);
  }
}

function undoMove(hero) {
  if (!view.canUndoMove || !undoSnapshot || hero.hasActed) return;
  hero.x = undoSnapshot.x; hero.y = undoSnapshot.y;
  hero.drawX = hero.x; hero.drawY = hero.y;
  hero.hasMoved = false;
  view.canUndoMove = false;
  undoSnapshot = null;
  view.mode = 'move';
  addLogLine(state, hero.name + ' steps back — move undone.', 'info');
  sound.select();
  refreshAll();
}

// ---- campaign / screen control ----------------------------------------------
function startBattle(mapIndex) {
  campaign.mapIndex = mapIndex;
  mapStartSnapshot = {
    heroHp: { ...campaign.heroHp },
    secondWindUsed: campaign.secondWindUsed,
    kills: campaign.stats.kills,
    heroesFallen: campaign.stats.heroesFallen,
  };
  const rng = createSeededRng(seed + mapIndex * 7919);
  state = createBattle(campaign, rng);
  screen = 'battle';
  busy = false;
  view.mode = 'move';
  view.hover = null;
  view.inspectedUnit = null;
  view.canUndoMove = false;
  fx = createEffectsLayer();
  hideOverlay(overlayEl);
  refreshAll();
  beginTurn(activeUnit(state));
}

function retryCurrentMap() {
  if (mapStartSnapshot) {
    campaign.heroHp = { ...mapStartSnapshot.heroHp };
    campaign.secondWindUsed = mapStartSnapshot.secondWindUsed;
    campaign.stats.kills = mapStartSnapshot.kills;
    campaign.stats.heroesFallen = mapStartSnapshot.heroesFallen;
  }
  startBattle(campaign.mapIndex);
}

function showTitle() {
  screen = 'title';
  campaign = createCampaign(seed);
  campaign.unlockedMaps = Math.max(1, campaign.unlockedMaps);
  const rng = createSeededRng(seed);
  state = createBattle(campaign, rng);
  showOverlay(overlayEl, titleOverlayHtml(campaign));
  refreshAll();
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  ensureAudioStarted();
  const action = button.dataset.action;
  const hero = heroToAct();
  if (action === 'start-map') {
    const mapIndex = Number(button.dataset.map || 0);
    if (mapIndex > 0 && campaign.mapIndex === 0 && Object.keys(campaign.heroHp).length === 0) {
      // Jumping ahead from the title: fresh roster, no boons.
      campaign = createCampaign(seed);
      campaign.unlockedMaps = 3;
    }
    startBattle(mapIndex);
  } else if (action === 'choose-boon') {
    const boon = BOON_DEFINITIONS.find((b) => b.id === button.dataset.boon);
    if (boon && !campaign.boons.includes(boon.id)) campaign.boons.push(boon.id);
    if (boon && boon.id === 'cloaks') {
      for (const kind of Object.keys(campaign.heroHp)) campaign.heroHp[kind] += 5;
    }
    sound.boon();
    startBattle(campaign.mapIndex + 1);
  } else if (action === 'retry-map') {
    retryCurrentMap();
  } else if (action === 'play-again') {
    campaign = createCampaign(seed);
    campaign.unlockedMaps = 3;
    startBattle(0);
  } else if (action === 'back-to-title') {
    const unlocked = campaign.unlockedMaps;
    showTitle();
    campaign.unlockedMaps = unlocked;
    showOverlay(overlayEl, titleOverlayHtml(campaign));
  } else if (action === 'close-help') {
    hideOverlay(overlayEl);
  } else if (action === 'show-help') {
    showOverlay(overlayEl, helpOverlayHtml());
  } else if (action === 'toggle-threat') {
    view.showThreat = !view.showThreat;
    refreshAll();
  } else if (action === 'toggle-mute') {
    setMuted(!isMuted());
    refreshPanel();
  } else if (action === 'mode-attack' && hero && !busy) {
    view.mode = 'attack';
    sound.select();
    refreshAll();
  } else if (action === 'mode-ability' && hero && !busy) {
    const ability = abilityById(hero, button.dataset.ability);
    if (ability) armAbilityMode(hero, ability);
  } else if (action === 'undo-move' && hero && !busy) {
    undoMove(hero);
  } else if (action === 'wait' && hero && !busy) {
    endTurn(hero);
  }
});

attachBoardInput(canvas, { onHoverTile, onClickTile, onCancel, onKey });

// ---- boot ---------------------------------------------------------------------
if (shotMode) {
  const rng = createSeededRng(seed);
  const staged = stageShotByName(shotName, campaign, rng);
  if (staged) {
    state = staged.state;
    view.mode = staged.view.mode || 'move';
    view.hover = staged.view.hover || null;
    view.cursor = view.hover;
    if (staged.view.screen === 'boon') {
      screen = 'boon';
      boonChoices = BOON_DEFINITIONS.filter((b) => ['swift', 'bright', 'wind'].includes(b.id));
      showOverlay(overlayEl, boonOverlayHtml(state, boonChoices, MAP_DEFINITIONS[1].name));
    } else {
      screen = 'battle';
    }
    refreshAll();
  } else {
    showTitle();
  }
} else {
  showTitle();
}

let lastFrame = performance.now();
function frameLoop(now) {
  const delta = Math.min(100, now - lastFrame);
  lastFrame = now;
  stepTweens(now);
  updateEffects(fx, delta);
  if (state) {
    if (screen === 'title') drawTitleScene(ctx, state, now);
    else drawBattleBoard(ctx, state, boardView(), fx, now);
  }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

export { livingEnemies };

// Combat maths and resolution. forecastAttack is the single source of truth:
// the panel shows exactly the numbers resolveAttack then rolls against, and
// every modifier is a labelled line so a miss always explains itself.

import { COMBAT_RULES, clampNumber, manhattanDistance, tileKey } from './config.js';
import { terrainAt } from './maps.js';
import { hasLineOfSight, isTileBlocked, unitAtTile } from './pathfinding.js';
import { addLogLine, checkBattleEnd, isBurningTile } from './state.js';

export function weaponRangeFor(state, unit) {
  let maxRange = unit.def.maxRange;
  // High ground stretches bows and ember-lobs; melee reach stays put.
  if (terrainAt(state.mapDef, unit.x, unit.y) === '^' && unit.def.minRange >= 2) maxRange += 1;
  if (terrainAt(state.mapDef, unit.x, unit.y) === '^' && unit.kind === 'pyre') maxRange += 1;
  return { min: unit.def.minRange, max: maxRange };
}

export function isFlanking(state, attacker, target) {
  if (attacker.faction !== 'hero') return false;
  for (const ally of state.units) {
    if (!ally.alive || ally.faction !== 'hero' || ally.id === attacker.id) continue;
    if (manhattanDistance(ally, target) === 1) return true;
  }
  return false;
}

export function bulwarkProtects(state, unit) {
  if (unit.faction !== 'hero') return false;
  for (const ally of state.units) {
    if (!ally.alive || ally.kind !== 'warden' || ally.id === unit.id) continue;
    if (ally.bulwarkUntilRound >= state.round && manhattanDistance(ally, unit) === 1) return true;
  }
  return false;
}

export function forecastAttack(state, attacker, target, options) {
  const opts = options || {};
  const range = weaponRangeFor(state, attacker);
  const distance = manhattanDistance(attacker, target);
  const isRanged = attacker.def.maxRange >= 2 && distance >= 2;
  const lines = [];
  let hit = COMBAT_RULES.baseHit;
  lines.push({ label: 'Base hit', value: COMBAT_RULES.baseHit + '%' });

  if (attacker.def.hitPenalty) {
    hit -= attacker.def.hitPenalty;
    lines.push({ label: attacker.name + ' is clumsy', value: '−' + attacker.def.hitPenalty + '%' });
  }
  if (attacker.faction === 'hero' && state.campaign.boons.includes('bright')) {
    hit += 10;
    lines.push({ label: 'Brighter Flames boon', value: '+10%' });
  }
  if (terrainAt(state.mapDef, attacker.x, attacker.y) === '^' && isRanged) {
    hit += COMBAT_RULES.highGroundHitBonus;
    lines.push({ label: 'High ground', value: '+' + COMBAT_RULES.highGroundHitBonus + '%' });
  }
  let evasion = target.def.evasion;
  if (target.statuses.soaked > 0) {
    evasion -= COMBAT_RULES.soakedEvasionPenalty;
    lines.push({ label: 'Target Soaked', value: '+' + COMBAT_RULES.soakedEvasionPenalty + '% hit' });
  }
  if (target.smokeUntilRound >= state.round) {
    evasion += COMBAT_RULES.smokeEvasionBonus;
    lines.push({ label: 'Smoke Veil', value: '−' + COMBAT_RULES.smokeEvasionBonus + '% hit' });
  }
  if (evasion !== 0) {
    hit -= evasion;
    lines.push({ label: 'Target evasion ' + target.def.evasion, value: (evasion > 0 ? '−' : '+') + Math.abs(evasion) + '%' });
  }
  const targetTerrain = terrainAt(state.mapDef, target.x, target.y);
  if (targetTerrain === 'r' && isRanged) {
    hit -= COMBAT_RULES.reedsCoverEvasion;
    lines.push({ label: 'Reeds cover (ranged)', value: '−' + COMBAT_RULES.reedsCoverEvasion + '%' });
  }
  if (targetTerrain === '^' && terrainAt(state.mapDef, attacker.x, attacker.y) !== '^') {
    hit -= COMBAT_RULES.highGroundEvasion;
    lines.push({ label: 'Target on high ground', value: '−' + COMBAT_RULES.highGroundEvasion + '%' });
  }
  hit = clampNumber(hit, COMBAT_RULES.minHit, COMBAT_RULES.maxHit);

  let crit = attacker.def.crit;
  const flanking = isFlanking(state, attacker, target);
  if (flanking && attacker.def.flankCritBonus) {
    crit += attacker.def.flankCritBonus;
    lines.push({ label: 'Flanking ally!', value: '+' + attacker.def.flankCritBonus + '% crit' });
  }

  let damageLow = Math.max(1, attacker.def.damageLow - target.def.armor);
  let damageHigh = Math.max(1, attacker.def.damageHigh - target.def.armor);
  if (target.def.armor > 0) lines.push({ label: 'Armor ' + target.def.armor, value: '−' + target.def.armor + ' dmg' });
  // Combo rule, shown in the forecast: soaked targets take +50% from the
  // Pyre Adept's fire (and any shock), which is the soak→burn play.
  const soakedCombo = target.statuses.soaked > 0 && (attacker.kind === 'pyre' || attacker.def.shockWeapon);
  if (soakedCombo) {
    damageLow = Math.round(damageLow * (1 + COMBAT_RULES.soakedShockBonus));
    damageHigh = Math.round(damageHigh * (1 + COMBAT_RULES.soakedShockBonus));
    lines.push({ label: 'Soaked + fire combo!', value: '+50% dmg' });
  }
  if (bulwarkProtects(state, target)) {
    damageLow = Math.max(1, Math.round(damageLow * (1 - COMBAT_RULES.bulwarkDamageCut)));
    damageHigh = Math.max(1, Math.round(damageHigh * (1 - COMBAT_RULES.bulwarkDamageCut)));
    lines.push({ label: 'Warden Bulwark', value: '−30% dmg' });
  }

  const inRange = distance >= range.min && distance <= range.max;
  const los = !isRanged || hasLineOfSight(state, attacker, target);
  let counter = null;
  if (!opts.noCounter && target.alive) {
    const targetRange = weaponRangeFor(state, target);
    if (distance >= targetRange.min && distance <= targetRange.max
        && (!isRanged || hasLineOfSight(state, target, attacker))) {
      counter = {
        hit: clampNumber(COMBAT_RULES.baseHit - (target.def.hitPenalty || 0) - attacker.def.evasion,
          COMBAT_RULES.minHit, COMBAT_RULES.maxHit),
        damageLow: Math.max(1, target.def.damageLow - attacker.def.armor),
        damageHigh: Math.max(1, target.def.damageHigh - attacker.def.armor),
      };
    }
  }
  const effects = [];
  if (attacker.def.appliesBurn) effects.push('Burning 2/turn ×2');
  if (attacker.def.appliesPoison) effects.push('Poison 1/turn ×3');
  if (attacker.def.appliesSoak) effects.push('Soaked');
  if (attacker.def.splash) effects.push('50% splash to neighbours');
  if (opts.pin) effects.push('Pinned −2 move');

  return {
    attacker, target, hit, crit, damageLow, damageHigh, lines, effects,
    inRange, los, counter, isRanged, distance, flanking,
    blockedReason: !inRange
      ? (distance < range.min ? 'Too close — min range ' + range.min : 'Out of range (max ' + range.max + ')')
      : (!los ? 'No line of sight — dusk pine' : null),
  };
}

export function expectedDamage(forecast) {
  const avg = (forecast.damageLow + forecast.damageHigh) / 2;
  return (forecast.hit / 100) * avg * (1 + (forecast.crit / 100) * 0.5);
}

// Apply damage, handle death / Second Wind, return a report for effects+log.
export function applyDamageToUnit(state, unit, amount, sourceLabel) {
  if (!unit.alive || amount <= 0) return { died: false, dealt: 0 };
  unit.hp -= amount;
  unit.flash = 1;
  let died = false;
  if (unit.hp <= 0) {
    if (unit.faction === 'hero' && state.campaign.boons.includes('wind')
        && !state.campaign.secondWindUsed) {
      state.campaign.secondWindUsed = true;
      unit.hp = Math.ceil(unit.maxHp / 2);
      unit.revived = true;
      addLogLine(state, unit.name + ' catches a Second Wind and rises at ' + unit.hp + ' HP!', 'good');
    } else {
      unit.hp = 0;
      unit.alive = false;
      died = true;
      state.queue = state.queue.filter((id) => id !== unit.id);
      if (unit.faction === 'enemy') {
        state.killsThisMap += 1;
        state.campaign.stats.kills += 1;
      } else {
        state.campaign.stats.heroesFallen += 1;
      }
      addLogLine(state, unit.name + ' falls' + (sourceLabel ? ' to ' + sourceLabel : '') + '.', unit.faction === 'hero' ? 'bad' : 'good');
    }
  }
  checkBattleEnd(state);
  return { died, dealt: amount };
}

export function applyStatus(unit, statusId, turns) {
  unit.statuses[statusId] = Math.max(unit.statuses[statusId] || 0, turns);
}

// One attack roll. Returns events the animator turns into lunges/floaters.
export function resolveAttack(state, attacker, target, options) {
  const opts = options || {};
  const forecast = forecastAttack(state, attacker, target, opts);
  const events = [];
  const roll = state.rng.nextInt(1, 100);
  if (roll > forecast.hit) {
    let reason = 'dodged';
    if (terrainAt(state.mapDef, target.x, target.y) === 'r' && forecast.isRanged) reason = 'reeds cover';
    else if (target.smokeUntilRound >= state.round) reason = 'smoke veil';
    else if (target.def.evasion >= 20) reason = 'too quick';
    addLogLine(state, attacker.name + ' misses ' + target.name + ' — ' + reason + ' (' + forecast.hit + '% to hit).', 'miss');
    events.push({ type: 'miss', attacker, target, reason });
    return { forecast, events, hit: false };
  }
  const crit = state.rng.chance(forecast.crit);
  let damage = state.rng.nextInt(forecast.damageLow, forecast.damageHigh);
  if (crit) damage = Math.round(damage * COMBAT_RULES.critMultiplier);
  addLogLine(state, attacker.name + ' hits ' + target.name + ' for ' + damage + (crit ? ' — CRIT!' : '') + '.', crit ? 'crit' : 'hit');
  events.push({ type: 'hit', attacker, target, damage, crit });
  const report = applyDamageToUnit(state, target, damage, attacker.name);
  events[events.length - 1].died = report.died;

  if (target.alive) {
    if (attacker.def.appliesBurn) { applyStatus(target, 'burn', 2); events.push({ type: 'status', target, status: 'burn' }); }
    if (attacker.def.appliesPoison) { applyStatus(target, 'poison', 3); events.push({ type: 'status', target, status: 'poison' }); }
    if (attacker.def.appliesSoak) { applyStatus(target, 'soaked', 2); events.push({ type: 'status', target, status: 'soaked' }); }
    if (opts.pin) { applyStatus(target, 'pinned', 1); events.push({ type: 'status', target, status: 'pinned' }); }
  }
  // Splash: neighbours of the target take half, friend or foe.
  if (attacker.def.splash) {
    for (const other of state.units.slice()) {
      if (!other.alive || other.id === target.id || other.id === attacker.id) continue;
      if (manhattanDistance(other, target) !== 1) continue;
      const splashDamage = Math.max(1, Math.round(damage * attacker.def.splash));
      addLogLine(state, 'Embers splash ' + other.name + ' for ' + splashDamage + '.', 'hit');
      const splashReport = applyDamageToUnit(state, other, splashDamage, 'splashing embers');
      events.push({ type: 'splash', target: other, damage: splashDamage, died: splashReport.died });
      if (other.alive) applyStatus(other, 'burn', 2);
    }
  }
  // Counterattack if the target survived and can reach back.
  if (!opts.noCounter && target.alive && attacker.alive && forecast.counter) {
    addLogLine(state, target.name + ' counterattacks!', 'info');
    const counterResult = resolveAttack(state, target, attacker, { noCounter: true });
    events.push(...counterResult.events.map((e) => ({ ...e, counter: true })));
  }
  return { forecast, events, hit: true, damage, crit };
}

// Push a unit away from a source tile; walls, units and hazards add damage.
export function pushUnitAway(state, unit, fromX, fromY, tiles) {
  const dx = Math.sign(unit.x - fromX);
  const dy = Math.sign(unit.y - fromY);
  const stepX = dx !== 0 ? dx : 0;
  const stepY = dx !== 0 ? 0 : dy;
  let moved = 0;
  let collision = false;
  for (let i = 0; i < tiles; i++) {
    const nx = unit.x + stepX, ny = unit.y + stepY;
    if (isTileBlocked(state, nx, ny) || unitAtTile(state, nx, ny)) { collision = true; break; }
    unit.x = nx; unit.y = ny; moved += 1;
  }
  let bonus = 0;
  if (collision) bonus += 3;
  if (isBurningTile(state, unit.x, unit.y)) bonus += burnDamageFor(state);
  if (terrainAt(state.mapDef, unit.x, unit.y) === '~') applyStatus(unit, 'soaked', 2);
  if (bonus > 0) {
    addLogLine(state, unit.name + ' is shoved ' + moved + ' tile(s)' + (collision ? ' into an obstacle' : ' into the flames') + ' for ' + bonus + '.', 'hit');
    applyDamageToUnit(state, unit, bonus, 'the shove');
  } else {
    addLogLine(state, unit.name + ' is shoved back ' + moved + ' tile(s).', 'info');
  }
  return { moved, collision, bonus };
}

export function burnDamageFor(state) {
  return COMBAT_RULES.burningGroundDamage + (state.campaign.boons.includes('ember') ? 2 : 0);
}

// Start-of-turn status ticks. Returns events for floating numbers.
export function tickStatusesAtTurnStart(state, unit) {
  const events = [];
  if (terrainAt(state.mapDef, unit.x, unit.y) === '~') applyStatus(unit, 'soaked', 1);
  if (unit.statuses.burn > 0) {
    const dmg = COMBAT_RULES.burnDamage + (state.campaign.boons.includes('ember') ? 2 : 0);
    addLogLine(state, unit.name + ' burns for ' + dmg + '.', 'bad');
    const report = applyDamageToUnit(state, unit, dmg, 'burning');
    events.push({ type: 'dot', target: unit, damage: dmg, status: 'burn', died: report.died });
    unit.statuses.burn -= 1;
  }
  if (unit.alive && unit.statuses.poison > 0) {
    addLogLine(state, unit.name + ' takes ' + COMBAT_RULES.poisonDamage + ' poison damage.', 'bad');
    const report = applyDamageToUnit(state, unit, COMBAT_RULES.poisonDamage, 'poison');
    events.push({ type: 'dot', target: unit, damage: COMBAT_RULES.poisonDamage, status: 'poison', died: report.died });
    unit.statuses.poison -= 1;
  }
  for (const key of ['soaked']) {
    if (unit.statuses[key] > 0) unit.statuses[key] -= 1;
  }
  for (const abilityId of Object.keys(unit.cooldowns)) {
    if (unit.cooldowns[abilityId] > 0) unit.cooldowns[abilityId] -= 1;
  }
  return events;
}

// End-of-turn ground hazards: burning tiles and standing beside a brazier.
export function tickGroundHazardsAtTurnEnd(state, unit) {
  const events = [];
  if (!unit.alive) return events;
  if (isBurningTile(state, unit.x, unit.y)) {
    const dmg = burnDamageFor(state);
    addLogLine(state, unit.name + ' ends the turn in burning oil for ' + dmg + '.', 'bad');
    const report = applyDamageToUnit(state, unit, dmg, 'burning oil');
    events.push({ type: 'dot', target: unit, damage: dmg, status: 'burn', died: report.died });
    if (unit.alive) applyStatus(unit, 'burn', 2);
    return events;
  }
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (terrainAt(state.mapDef, unit.x + dx, unit.y + dy) === 'b') {
      addLogLine(state, unit.name + ' scorches beside the brazier for ' + COMBAT_RULES.brazierDamage + '.', 'bad');
      const report = applyDamageToUnit(state, unit, COMBAT_RULES.brazierDamage, 'the brazier');
      events.push({ type: 'dot', target: unit, damage: COMBAT_RULES.brazierDamage, status: 'burn', died: report.died });
      break;
    }
  }
  return events;
}

export function igniteOilPatch(state, centerX, centerY) {
  const lit = [];
  for (let x = centerX - 1; x <= centerX + 1; x++) {
    for (let y = centerY - 1; y <= centerY + 1; y++) {
      if (isTileBlocked(state, x, y)) continue;
      state.burningTiles[tileKey(x, y)] = 2;
      lit.push({ x, y });
    }
  }
  return lit;
}

// DOM side of the game: initiative queue, unit card, damage forecast, action
// buttons, combat log, and the full-screen overlays (title / boon / end /
// help). Buttons carry data-action attributes; main.js delegates the clicks.

import { TERRAIN_INFO } from './config.js';
import { terrainAt } from './maps.js';
import { activeUnit, unitById } from './state.js';
import { statusLabel } from './units.js';
import { describeIntent } from './ai.js';

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function portraitHtml(unit, extraClass) {
  const initial = unit.name.replace(/^(The )/, '').charAt(0);
  return '<span class="portrait ' + (extraClass || '') + ' ' + unit.faction + '"'
    + ' style="background:' + unit.def.color + '" title="' + escapeHtml(unit.name) + '">'
    + initial + '</span>';
}

export function renderTurnOrder(state) {
  const upcoming = state.queue.slice(0, 8)
    .map((id) => unitById(state, id)).filter((u) => u && u.alive);
  const chips = upcoming.map((unit, index) => {
    const isActive = index === 0;
    return '<div class="queue-chip' + (isActive ? ' active' : '') + ' ' + unit.faction + '">'
      + portraitHtml(unit, isActive ? 'big' : '')
      + '<span class="queue-name">' + escapeHtml(unit.name) + '</span>'
      + '<span class="queue-hp">' + unit.hp + '/' + unit.maxHp + '</span>'
      + (isActive ? '<span class="queue-now">NOW</span>' : '')
      + '</div>';
  }).join('');
  return '<div class="panel-section"><h3>⏳ Turn order <span class="dim">(speed)</span></h3>'
    + '<div class="queue">' + chips + '</div></div>';
}

export function statusPipsHtml(unit) {
  const pips = [];
  for (const [status, turns] of Object.entries(unit.statuses)) {
    if (turns > 0) pips.push('<span class="status-pip ' + status + '">' + statusLabel(status) + ' ' + turns + '</span>');
  }
  if (unit.bulwarkUntilRound >= 0 && unit.kind === 'warden') pips.push('<span class="status-pip shield">Bulwark</span>');
  return pips.join(' ');
}

export function renderUnitCard(state, unit, heading) {
  if (!unit) return '';
  const terrain = TERRAIN_INFO[terrainAt(state.mapDef, unit.x, unit.y)];
  const frac = Math.max(0, Math.round(unit.hp / unit.maxHp * 100));
  return '<div class="panel-section unit-card ' + unit.faction + '">'
    + '<h3>' + escapeHtml(heading || '') + '</h3>'
    + '<div class="unit-head">' + portraitHtml(unit, 'big')
    + '<div><div class="unit-name">' + escapeHtml(unit.name) + '</div>'
    + '<div class="dim">' + escapeHtml(unit.def.title) + ' · ' + escapeHtml(unit.def.weapon) + '</div></div></div>'
    + '<div class="hp-bar"><div class="hp-fill ' + unit.faction + '" style="width:' + frac + '%"></div>'
    + '<span>HP ' + unit.hp + ' / ' + unit.maxHp + '</span></div>'
    + '<div class="stat-grid">'
    + '<span>Move <b>' + unit.def.move + '</b></span>'
    + '<span>Range <b>' + unit.def.minRange + '–' + unit.def.maxRange + '</b></span>'
    + '<span>Damage <b>' + unit.def.damageLow + '–' + unit.def.damageHigh + '</b></span>'
    + '<span>Armor <b>' + unit.def.armor + '</b></span>'
    + '<span>Evasion <b>' + unit.def.evasion + '</b></span>'
    + '<span>Speed <b>' + unit.def.speed + '</b></span></div>'
    + '<div class="dim small">Standing on: <b>' + terrain.name + '</b></div>'
    + '<div>' + statusPipsHtml(unit) + '</div>'
    + (unit.faction === 'enemy' ? '<div class="intent-line">Intent: ' + describeIntent(unit) + '</div>' : '')
    + '</div>';
}

export function renderForecastPanel(forecast) {
  if (!forecast) return '';
  const f = forecast;
  const lines = f.lines.map((line) =>
    '<div class="forecast-line"><span>' + escapeHtml(line.label) + '</span><b>' + escapeHtml(line.value) + '</b></div>').join('');
  const counter = f.counter
    ? '<div class="forecast-counter">↩ Counter: ' + f.counter.hit + '% for '
      + f.counter.damageLow + '–' + f.counter.damageHigh + ' dmg</div>'
    : '<div class="forecast-counter safe">↩ No counterattack</div>';
  const effects = f.effects.length
    ? '<div class="forecast-effects">Applies: ' + f.effects.map(escapeHtml).join(' · ') + '</div>' : '';
  const blocked = f.blockedReason
    ? '<div class="forecast-blocked">✕ ' + escapeHtml(f.blockedReason) + '</div>'
    : '<div class="forecast-confirm">Click the target again to strike!</div>';
  return '<div class="panel-section forecast">'
    + '<h3>⚔ Forecast</h3>'
    + '<div class="forecast-head">' + portraitHtml(f.attacker) + '<b>' + escapeHtml(f.attacker.name) + '</b>'
    + '<span class="dim">→</span>' + portraitHtml(f.target) + '<b>' + escapeHtml(f.target.name) + '</b></div>'
    + '<div class="forecast-numbers">'
    + '<div><span class="big-num">' + f.hit + '%</span><span class="dim"> hit</span></div>'
    + '<div><span class="big-num dmg">' + f.damageLow + '–' + f.damageHigh + '</span><span class="dim"> dmg</span></div>'
    + '<div><span class="big-num crit">' + f.crit + '%</span><span class="dim"> crit ×1.5</span></div>'
    + '</div>' + lines + effects + counter + blocked + '</div>';
}

export function renderActionButtons(state, view) {
  const unit = activeUnit(state);
  if (!unit || unit.faction !== 'hero' || state.over) {
    return '<div class="panel-section"><h3>Actions</h3><div class="dim">'
      + (state.over ? 'The battle is decided.' : 'The husks are moving…') + '</div></div>';
  }
  const buttons = [];
  buttons.push('<button class="action-btn' + (view.mode === 'attack' ? ' armed' : '') + '" data-action="mode-attack"'
    + (unit.hasActed ? ' disabled' : '') + '>⚔ Attack</button>');
  (unit.def.abilities || []).forEach((ability, i) => {
    const cd = unit.cooldowns[ability.id] || 0;
    buttons.push('<button class="action-btn' + (view.mode === ability.id ? ' armed' : '') + '"'
      + ' data-action="mode-ability" data-ability="' + ability.id + '"'
      + ((unit.hasActed || cd > 0) ? ' disabled' : '') + ' title="' + escapeHtml(ability.blurb) + '">'
      + ability.icon + ' ' + escapeHtml(ability.name)
      + (cd > 0 ? ' <span class="cd">cd ' + cd + '</span>' : '')
      + ' <span class="key">' + (i + 1) + '</span></button>');
  });
  if (view.canUndoMove) {
    buttons.push('<button class="action-btn" data-action="undo-move">↩ Undo move <span class="key">U</span></button>');
  }
  buttons.push('<button class="action-btn wait" data-action="wait">⏭ Wait / End turn <span class="key">E</span></button>');
  const hint = view.mode === 'move'
    ? 'Blue = move · red frame = weapon reach · click a husk to strike.'
    : view.mode === 'attack'
      ? 'Click a husk in the red zone to strike it.'
      : 'Choose a target for the ability. Esc / right-click cancels.';
  return '<div class="panel-section"><h3>Actions — ' + escapeHtml(unit.name) + '</h3>'
    + '<div class="action-grid">' + buttons.join('') + '</div>'
    + '<div class="dim small">' + hint + '</div></div>';
}

export function renderCombatLog(state) {
  const lines = state.log.slice(-4).map((entry) =>
    '<div class="log-line ' + entry.tone + '">' + escapeHtml(entry.text) + '</div>').join('');
  return '<div class="panel-section log"><h3>📜 Combat log</h3>' + lines + '</div>';
}

export function renderSidePanel(panelEl, state, view) {
  const inspected = view.inspectedUnit || activeUnit(state);
  panelEl.innerHTML =
    renderTurnOrder(state)
    + renderUnitCard(state, inspected, view.inspectedUnit && view.inspectedUnit !== activeUnit(state) ? 'Inspecting' : 'Active keeper')
    + (view.forecast ? renderForecastPanel(view.forecast) : '')
    + renderActionButtons(state, view)
    + renderCombatLog(state)
    + '<div class="panel-tools">'
    + '<button class="tool-btn' + (view.showThreat ? ' armed' : '') + '" data-action="toggle-threat">👁 Threat (T)</button>'
    + '<button class="tool-btn" data-action="toggle-mute">' + (view.muted ? '🔇 Muted (M)' : '🔊 Sound (M)') + '</button>'
    + '<button class="tool-btn" data-action="show-help">? Help</button>'
    + '</div>';
}

// ---- full-screen overlays ------------------------------------------------

export function showOverlay(overlayEl, html) {
  overlayEl.innerHTML = html;
  overlayEl.classList.add('visible');
}

export function hideOverlay(overlayEl) {
  overlayEl.classList.remove('visible');
  overlayEl.innerHTML = '';
}

export function titleOverlayHtml(campaign) {
  const mapButtons = [0, 1, 2].map((i) => {
    const unlocked = i < campaign.unlockedMaps;
    const names = ['1 · The Ford', '2 · Reedbed Ambush', '3 · The Bell Below'];
    return '<button class="map-btn" data-action="start-map" data-map="' + i + '"'
      + (unlocked ? '' : ' disabled') + '>' + (unlocked ? '🏮 ' : '🔒 ') + names[i] + '</button>';
  }).join('');
  return '<div class="overlay-card title-card">'
    + '<div class="title-kicker">A turn-based tactics watch</div>'
    + '<h1>Lanterns of<br>the Ninth Ford</h1>'
    + '<p class="title-story">At dusk, five lantern-keepers hold a river ford and its shrine '
    + 'against the tide-husks rising from the water. Position, terrain and combos decide who '
    + 'sees the dawn — soak a husk, then burn it; push it into the oil; flank it with the Scout.</p>'
    + '<button class="big-btn" data-action="start-map" data-map="0">🏮 Begin the Watch</button>'
    + '<div class="map-select">' + mapButtons + '</div>'
    + '<div class="howto"><h3>How to play</h3>'
    + '<p><b>Mouse:</b> click blue tiles to move, hover a husk for the damage forecast, click it to strike. '
    + 'Right-click / Esc cancels.</p>'
    + '<p><b>Keyboard:</b> arrows/WASD move the cursor, Enter confirms, 1–2 abilities, '
    + 'E wait, T threat overlay, M mute, R restart map.</p>'
    + '<p><b>Win:</b> clear all 3 maps. <b>Lose:</b> every keeper falls, or the shrine goes dark. '
    + 'Between maps, choose a boon. Watch the red bell zone — move out before it tolls!</p></div>'
    + '</div>';
}

export function boonOverlayHtml(state, boonChoices, nextMapName) {
  const roster = state.units.filter((u) => u.faction === 'hero').map((hero) => {
    const frac = Math.max(0, Math.round(hero.hp / hero.maxHp * 100));
    return '<div class="roster-row">' + portraitHtml(hero)
      + '<span class="roster-name">' + escapeHtml(hero.name) + '</span>'
      + '<span class="roster-bar"><span style="width:' + frac + '%"></span></span>'
      + '<span class="dim">' + hero.hp + '/' + hero.maxHp + '</span></div>';
  }).join('');
  const cards = boonChoices.map((boon) =>
    '<button class="boon-card" data-action="choose-boon" data-boon="' + boon.id + '">'
    + '<span class="boon-icon">' + boon.icon + '</span>'
    + '<span class="boon-name">' + escapeHtml(boon.name) + '</span>'
    + '<span class="boon-blurb">' + escapeHtml(boon.blurb) + '</span></button>').join('');
  return '<div class="overlay-card boon-card-wrap">'
    + '<div class="title-kicker">Map cleared · the ford holds</div>'
    + '<h1 class="smaller">Victory — choose a boon</h1>'
    + '<p class="dim">The keepers rest and recover half their wounds. '
    + 'Next: <b>' + escapeHtml(nextMapName) + '</b>. Boons stack for the whole watch.</p>'
    + '<div class="roster">' + roster + '</div>'
    + '<div class="boon-row">' + cards + '</div>'
    + '<div class="dim small">Campaign: ' + state.campaign.stats.kills + ' husks felled · '
    + state.campaign.boons.length + ' boon(s) already taken</div>'
    + '</div>';
}

export function endOverlayHtml(state, wonCampaign) {
  const stats = state.campaign.stats;
  const standing = state.units.filter((u) => u.faction === 'hero' && u.alive)
    .map((u) => u.name).join(', ') || 'none';
  if (state.over === 'victory' && wonCampaign) {
    return '<div class="overlay-card">'
      + '<div class="title-kicker">The bell is silent · dawn breaks</div>'
      + '<h1 class="smaller">🌅 The Ford Holds!</h1>'
      + '<p class="title-story">The Bell Warden sinks beneath the ninth ford and the shrine lantern '
      + 'burns on into morning. The watch is kept.</p>'
      + '<div class="end-stats">'
      + '<div><b>' + stats.kills + '</b><span>husks felled</span></div>'
      + '<div><b>' + stats.rounds + '</b><span>rounds fought</span></div>'
      + '<div><b>' + stats.heroesFallen + '</b><span>keepers fallen</span></div>'
      + '<div><b>' + state.campaign.boons.length + '</b><span>boons taken</span></div></div>'
      + '<p class="dim">Still standing: ' + escapeHtml(standing) + '</p>'
      + '<button class="big-btn" data-action="play-again">🏮 Play Again</button>'
      + '<button class="map-btn" data-action="back-to-title">Title screen</button></div>';
  }
  return '<div class="overlay-card">'
    + '<div class="title-kicker">The lanterns gutter…</div>'
    + '<h1 class="smaller">🌑 Defeat</h1>'
    + '<p class="title-story">' + escapeHtml(state.defeatReason || 'The ford is lost.') + '</p>'
    + '<div class="end-stats">'
    + '<div><b>' + stats.kills + '</b><span>husks felled</span></div>'
    + '<div><b>' + state.killsThisMap + '</b><span>felled this map</span></div>'
    + '<div><b>' + stats.rounds + '</b><span>rounds fought</span></div></div>'
    + '<button class="big-btn" data-action="retry-map">↩ Retry this map</button>'
    + '<button class="map-btn" data-action="back-to-title">Title screen</button></div>';
}

export function helpOverlayHtml() {
  return '<div class="overlay-card help-card">'
    + '<h1 class="smaller">Keeper’s handbook</h1>'
    + '<div class="howto">'
    + '<p><b>Turn order</b> is individual initiative — fastest first, shown top-right. '
    + 'On a keeper’s turn: move (blue), then one action, or act without moving.</p>'
    + '<p><b>Terrain:</b> ford water costs 2 and Soaks · reeds give +25% evasion vs ranged · '
    + 'high ground +1 range/+15% hit for shooters · braziers scorch neighbours · pines block sight.</p>'
    + '<p><b>Combos:</b> Tidecaller Soaks (−20% evasion, +50% fire damage) → Pyre Adept burns. '
    + 'Oil Flask + Surge push = burning husk. Scout crits +40% when an ally flanks. '
    + 'Warden Bulwark shields adjacent allies.</p>'
    + '<p><b>Enemies:</b> husks hit hard, skitters hunt the wounded, spitters poison, '
    + 'the acolyte heals — dive it. The Bell Warden telegraphs a 3×3 toll a full round ahead.</p>'
    + '<p><b>Keys:</b> arrows/WASD cursor · Enter confirm · 1–2 abilities · E wait · '
    + 'U undo move · T threat · M mute · R restart · Esc cancel/close.</p></div>'
    + '<button class="big-btn" data-action="close-help">Back to the ford</button></div>';
}

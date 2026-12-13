// Stat blocks for the five lantern-keepers, the four husk kinds and the boss.
// Abilities are data here; combat.js and main.js interpret them.

export const HERO_DEFINITIONS = [
  {
    kind: 'warden', name: 'Warden', title: 'Spear & tower shield', color: '#2ec4b6',
    maxHp: 36, move: 4, speed: 6, armor: 3, evasion: 5,
    weapon: 'Ford spear', minRange: 1, maxRange: 2, damageLow: 6, damageHigh: 9, crit: 5,
    abilities: [
      { id: 'bulwark', name: 'Bulwark', icon: '🛡', cooldown: 3, target: 'self',
        blurb: 'Adjacent allies take 30% less damage until her next turn.' },
    ],
    blurb: 'Reach 2 spear. The wall the others stand behind.',
  },
  {
    kind: 'archer', name: 'Archer', title: 'Longbow of the watch', color: '#ffb84d',
    maxHp: 24, move: 4, speed: 9, armor: 1, evasion: 15,
    weapon: 'Longbow', minRange: 2, maxRange: 4, damageLow: 5, damageHigh: 8, crit: 15,
    abilities: [
      { id: 'pin', name: 'Pinning Shot', icon: '📌', cooldown: 2, target: 'enemy',
        blurb: 'A shot that also pins: target −2 move next turn.' },
    ],
    blurb: 'Range 2–4. +1 range and +15% hit from high ground.',
  },
  {
    kind: 'pyre', name: 'Pyre Adept', title: 'Brazier staff', color: '#ff7a3c',
    maxHp: 22, move: 3, speed: 5, armor: 0, evasion: 5,
    weapon: 'Ember lob', minRange: 1, maxRange: 3, damageLow: 5, damageHigh: 8, crit: 5,
    splash: 0.5, appliesBurn: true,
    abilities: [
      { id: 'oil', name: 'Oil Flask', icon: '🫙', cooldown: 3, target: 'tile', range: 3,
        blurb: 'A 3×3 patch burns for 2 turns. Push husks into it!' },
    ],
    blurb: 'Splashes 50% to neighbours and sets targets Burning.',
  },
  {
    kind: 'tidecaller', name: 'Tidecaller', title: 'Wave crook', color: '#3fd68f',
    maxHp: 26, move: 4, speed: 7, armor: 1, evasion: 10,
    weapon: 'Soaking wave', minRange: 1, maxRange: 2, damageLow: 3, damageHigh: 5, crit: 5,
    appliesSoak: true, shockWeapon: false,
    abilities: [
      { id: 'mend', name: 'Mend', icon: '✚', cooldown: 2, target: 'ally', range: 3,
        blurb: 'Heal an ally in range 3 for 9 HP.' },
      { id: 'surge', name: 'Surge', icon: '🌊', cooldown: 2, target: 'enemy',
        blurb: 'Push an enemy 2 tiles. Walls and hazards hurt.' },
    ],
    blurb: 'Soaks enemies: −20% evasion, +50% from shock & burn combos.',
  },
  {
    kind: 'scout', name: 'Scout', title: 'Twin daggers', color: '#b388ff',
    maxHp: 23, move: 6, speed: 12, armor: 1, evasion: 25,
    weapon: 'Twin daggers', minRange: 1, maxRange: 1, damageLow: 5, damageHigh: 8, crit: 20,
    flankCritBonus: 40,
    abilities: [
      { id: 'smoke', name: 'Smoke Veil', icon: '💨', cooldown: 3, target: 'self',
        blurb: 'Self and adjacent allies +30% evasion until her next turn.' },
    ],
    blurb: 'Move 6. +40% crit when an ally flanks her target.',
  },
];

export const ENEMY_DEFINITIONS = {
  husk: {
    kind: 'husk', name: 'Tide Husk', title: 'Drowned brute', color: '#8fc7e8',
    maxHp: 20, move: 3, speed: 4, armor: 2, evasion: 0,
    weapon: 'Crushing arms', minRange: 1, maxRange: 1, damageLow: 5, damageHigh: 9, crit: 5,
    hitPenalty: 10, intent: 'sword',
    blurb: 'Slow, heavy, inaccurate. Soak it, then burn it.',
  },
  skitter: {
    kind: 'skitter', name: 'Skitter', title: 'Reed runner', color: '#a8e6ff',
    maxHp: 12, move: 6, speed: 11, armor: 0, evasion: 25,
    weapon: 'Bone claws', minRange: 1, maxRange: 1, damageLow: 3, damageHigh: 5, crit: 10,
    intent: 'sword',
    blurb: 'Fast and slippery. Hunts the weakest keeper.',
  },
  spitter: {
    kind: 'spitter', name: 'Spitter', title: 'Bile sac', color: '#7fe0c3',
    maxHp: 13, move: 3, speed: 6, armor: 0, evasion: 10,
    weapon: 'Bile spit', minRange: 2, maxRange: 3, damageLow: 3, damageHigh: 5, crit: 5,
    appliesPoison: true, intent: 'bow',
    blurb: 'Poisons from range 2–3. Fragile — dive it.',
  },
  acolyte: {
    kind: 'acolyte', name: 'Husk Acolyte', title: 'Bell cultist', color: '#c3b2ff',
    maxHp: 15, move: 3, speed: 8, armor: 1, evasion: 10,
    weapon: 'Drowned bolt', minRange: 1, maxRange: 2, damageLow: 3, damageHigh: 5, crit: 5,
    heals: 7, intent: 'cross',
    blurb: 'Heals the most wounded husk. Kill it first.',
  },
  bellwarden: {
    kind: 'bellwarden', name: 'Bell Warden', title: 'The Bell Below', color: '#d8f4ff',
    maxHp: 48, move: 2, speed: 5, armor: 3, evasion: 0,
    weapon: 'Bell slam', minRange: 1, maxRange: 2, damageLow: 7, damageHigh: 11, crit: 10,
    intent: 'bell', isBoss: true,
    blurb: 'Every 3rd turn it tolls: a telegraphed 3×3 blast. Move out!',
  },
};

export const BOON_DEFINITIONS = [
  { id: 'swift', icon: '👣', name: 'Swift Lanterns', blurb: 'All keepers +1 move for the rest of the watch.' },
  { id: 'bright', icon: '🏮', name: 'Brighter Flames', blurb: 'All keepers +10% hit chance.' },
  { id: 'wind', icon: '🌬', name: 'Second Wind', blurb: 'The first keeper to fall rises at half HP.' },
  { id: 'cloaks', icon: '🧥', name: 'Thick Cloaks', blurb: 'All keepers +5 max HP and heal 5.' },
  { id: 'ember', icon: '🔥', name: 'Hungry Embers', blurb: 'Burn and burning ground deal +2 damage.' },
  { id: 'oilskin', icon: '🛢', name: 'Oiled Boots', blurb: 'Water and reeds cost 1 move for keepers.' },
];

let nextUnitSerial = 1;

export function createUnit(definition, faction, x, y) {
  return {
    id: faction[0] + (nextUnitSerial++),
    kind: definition.kind,
    def: definition,
    name: definition.name,
    faction,
    x, y,
    drawX: x, drawY: y,
    hp: definition.maxHp,
    maxHp: definition.maxHp,
    alive: true,
    statuses: {},          // burn / poison / soaked / pinned -> turns left
    cooldowns: {},         // ability id -> turns left
    bulwarkUntilRound: -1,
    smokeUntilRound: -1,
    hasMoved: false,
    hasActed: false,
    flash: 0,
    intent: definition.intent || 'sword',
    bossTurns: 0,
    revived: false,
  };
}

export function resetUnitSerials() {
  nextUnitSerial = 1;
}

export function abilityById(unit, abilityId) {
  const list = unit.def.abilities || [];
  for (const ability of list) if (ability.id === abilityId) return ability;
  return null;
}

export function statusLabel(statusId) {
  return { burn: 'Burning', poison: 'Poisoned', soaked: 'Soaked', pinned: 'Pinned' }[statusId] || statusId;
}

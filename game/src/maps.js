// The three campaign maps as data. Terrain legend (see config TERRAIN_INFO):
//   . grass   = causeway   ~ ford water   r reeds   ^ high ground
//   b brazier T dusk pine  # river rock   S ford shrine
// Heroes always start on the lantern-lit west bank; husks rise from the east.

export const MAP_DEFINITIONS = [
  {
    id: 'ford',
    name: 'Map 1 · The Ford',
    objective: 'Defeat all 6 tide-husks crossing the ford.',
    shrine: false,
    intro: 'Dusk. The first husks are wading the ford. Hold the causeway!',
    terrain: [
      '..T...~~..#.',
      '.^^...~~....',
      '.....r~~.T..',
      '..r...~~....',
      '.b....==..b.',
      '......~~....',
      '..T..r~~..r.',
      '.^^...~~....',
      '....#..~~.T.',
    ],
    heroSpawns: [
      { x: 2, y: 5 }, { x: 1, y: 2 }, { x: 1, y: 6 }, { x: 2, y: 7 }, { x: 3, y: 3 },
    ],
    enemySpawns: [
      { kind: 'husk', x: 8, y: 3 }, { kind: 'husk', x: 9, y: 5 },
      { kind: 'husk', x: 10, y: 2 }, { kind: 'husk', x: 10, y: 6 },
      { kind: 'skitter', x: 8, y: 6 }, { kind: 'skitter', x: 9, y: 1 },
    ],
  },
  {
    id: 'reedbed',
    name: 'Map 2 · Reedbed Ambush',
    objective: 'Defeat all 8 husks. The shrine (12 HP) must survive!',
    shrine: true,
    intro: 'Spitters and a husk-acolyte hide in the reeds. Guard the shrine!',
    terrain: [
      '.T...rr..~~.',
      '..^^.rr..~~#',
      '....rrr.~~..',
      '.r....r.~~T.',
      '..S..b..==..',
      '.r....r.~~..',
      '....rrr.~~.r',
      '..^^.rr..~~.',
      '.T...rr.#~~.',
    ],
    heroSpawns: [
      { x: 3, y: 4 }, { x: 2, y: 1 }, { x: 1, y: 6 }, { x: 3, y: 6 }, { x: 4, y: 3 },
    ],
    enemySpawns: [
      { kind: 'husk', x: 8, y: 3 }, { kind: 'husk', x: 9, y: 5 },
      { kind: 'husk', x: 10, y: 4 }, { kind: 'skitter', x: 7, y: 6 },
      { kind: 'skitter', x: 8, y: 1 }, { kind: 'spitter', x: 10, y: 2 },
      { kind: 'spitter', x: 10, y: 6 }, { kind: 'acolyte', x: 11, y: 4 },
    ],
  },
  {
    id: 'bell',
    name: 'Map 3 · The Bell Below',
    objective: 'Destroy the Bell Warden. The shrine must survive!',
    shrine: true,
    intro: 'Something vast tolls beneath the ford. Break the Bell Warden!',
    terrain: [
      '..T..~~..#..',
      '.^^..~~..^^.',
      '....r~~.r...',
      '.b...~~...b.',
      '..S..====...',
      '.b...~~...b.',
      '....r~~.r...',
      '.^^..~~..^^.',
      '..T..~~..#..',
    ],
    heroSpawns: [
      { x: 3, y: 4 }, { x: 2, y: 1 }, { x: 1, y: 6 }, { x: 3, y: 7 }, { x: 4, y: 3 },
    ],
    enemySpawns: [
      { kind: 'bellwarden', x: 9, y: 4 },
      { kind: 'husk', x: 8, y: 3 }, { kind: 'husk', x: 8, y: 5 },
      { kind: 'skitter', x: 7, y: 1 }, { kind: 'skitter', x: 7, y: 7 },
      { kind: 'spitter', x: 10, y: 2 }, { kind: 'acolyte', x: 10, y: 6 },
    ],
  },
];

export function terrainAt(mapDef, x, y) {
  if (y < 0 || y >= mapDef.terrain.length) return '#';
  const row = mapDef.terrain[y];
  if (x < 0 || x >= row.length) return '#';
  return row[x];
}

export function findShrineTile(mapDef) {
  for (let y = 0; y < mapDef.terrain.length; y++) {
    const x = mapDef.terrain[y].indexOf('S');
    if (x >= 0) return { x, y };
  }
  return null;
}

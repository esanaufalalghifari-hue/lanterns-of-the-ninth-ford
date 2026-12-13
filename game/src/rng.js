// Deterministic seeded randomness. Every combat roll, AI tie-break and boon
// draft draws from one stream, so ?seed= replays and staged screenshots are
// byte-for-byte repeatable.

export function hashSeedText(text) {
  let hash = 2166136261;
  const str = String(text);
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createSeededRng(seedValue) {
  let state = (typeof seedValue === 'number' ? seedValue : hashSeedText(seedValue)) >>> 0;
  if (state === 0) state = 0x9e3779b9;

  function nextFloat() {
    // mulberry32: small, fast, good enough for dice.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  return {
    nextFloat,
    nextInt(low, high) {           // inclusive both ends
      return low + Math.floor(nextFloat() * (high - low + 1));
    },
    chance(percent) {
      return nextFloat() * 100 < percent;
    },
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        const tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
      }
      return copy;
    },
  };
}

export function readSeedFromUrl(searchText) {
  const params = new URLSearchParams(searchText || '');
  const raw = params.get('seed');
  if (raw === null || raw === '') return 20261213;
  const numeric = Number(raw);
  return Number.isFinite(numeric) ? numeric : hashSeedText(raw);
}

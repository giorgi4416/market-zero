/** Small seeded PRNG (mulberry32) so a day can be replayed in tests. State is a plain number on the game. */
export function nextRandom(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const between = (state, min, max) => min + (max - min) * nextRandom(state);
export const intBetween = (state, min, max) => Math.floor(between(state, min, max + 1));
export const pick = (state, list) => list[Math.floor(nextRandom(state) * list.length)];

export function weightedPick(state, list) {
  const total = list.reduce((sum, item) => sum + item.weight, 0);
  let roll = nextRandom(state) * total;
  for (const item of list) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return list[list.length - 1];
}

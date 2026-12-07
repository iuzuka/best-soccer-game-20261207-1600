// Seeded randomness only: a small mulberry32 generator plus the two helpers
// the match uses, so ?seed=N makes the crowd and the AI's choices repeatable.
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    /** A float in [low, high). */
    range(low, high) {
      return low + (high - low) * next();
    },
    /** An integer in [low, high]. */
    int(low, high) {
      return low + Math.floor(next() * (high - low + 1));
    },
  };
}

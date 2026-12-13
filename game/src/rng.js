// Deterministic seeded RNG so a battle (and its screenshots) replay identically.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    chance: (pct) => next() * 100 < pct,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}
export function seedFromQuery() {
  const q = new URLSearchParams(location.search);
  const n = parseInt(q.get('seed') || '7', 10);
  return Number.isFinite(n) ? n : 7;
}

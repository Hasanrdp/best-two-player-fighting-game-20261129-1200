// A tiny seeded random generator (mulberry32). The match sim draws
// all of its randomness from one stream created at reset, so the same
// seed and the same inputs always play the same match — the staged
// screenshots are reproducible frames of a real game, not paintings.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element of `items` with the stream, or a number in [min, max).
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

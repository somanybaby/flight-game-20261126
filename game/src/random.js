// A small seeded random source (mulberry32), so the same seed always deals
// the same valley, the same rings and the same hazards — a staged screenshot
// and a live game both draw from it.

/** A function of no arguments returning a number in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max). */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** A whole number in [min, max]. */
export function int(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** One element of `list`, each as likely as the next. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A value that wanders: a random walk clamped to [min, max]. */
export function wander(random, value, step, min, max) {
  return Math.min(max, Math.max(min, value + (random() * 2 - 1) * step));
}

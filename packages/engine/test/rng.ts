/**
 * Deterministic PRNG for the test suite, so nothing ever flakes.
 *
 * mulberry32 rather than a naive LCG: consecutive outputs of a weak LCG are correlated, and
 * Box-Muller pairs drawn from one land on visible lines, which biases Monte Carlo results.
 */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gauss(rng: () => number, mu = 0, sd = 1): number {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

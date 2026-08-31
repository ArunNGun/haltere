/**
 * Classical estimated-1RM equations.
 *
 * These exist for import compatibility, for display when a user asks "what would Epley say?", and
 * for the regression test that demonstrates why we do not prescribe from any of them.
 *
 * The engine's actual strength estimate is a filtered state over a PERSONAL load-rep curve. See
 * repCurve.ts and estimator.ts. Do not prescribe load from the functions in this file.
 *
 * Every one of these has a weak provenance. Epley (1985) is back-fitted from a printed poundage
 * chart in a self-published book with no sample and no error statistics. Brzycki (1993) is a
 * practitioner article with no empirical sample. Wathen and Lombardi are textbook chapters. Only
 * Mayhew has a primary dataset, and it is bench press only.
 */

import { param } from './evidence.js';

export type E1rmFormula =
  | 'epley'
  | 'brzycki'
  | 'lombardi'
  | 'oconner'
  | 'wathen'
  | 'mayhew'
  | 'lander';

const WEAK: import('./evidence.js').Evidence = {
  tier: 'C',
  source: 'Classical strength-and-conditioning equations, 1985-1994',
  note:
    'None derived from a large sample. The seven disagree by 5.8 percentage points at 10 reps ' +
    'and 8.8 at 12. Defensible window is 1-10 reps for all of them.',
};

/** Reps above which none of these equations is defensible. */
export const E1RM_REP_LIMIT = param('e1rm.repLimit', 10, WEAK, { unit: 'reps', editable: false });

/**
 * Estimated 1RM from a weight and rep count.
 *
 * Guards: reps < 1 returns the weight. Brzycki is singular at 37 reps and negative beyond; Lander
 * is singular at ~37.9. Both are clamped.
 */
export function estimate1RM(weight: number, reps: number, formula: E1rmFormula = 'epley'): number {
  if (!Number.isFinite(weight) || weight <= 0) return 0;
  const r = Math.max(1, reps);
  switch (formula) {
    case 'epley':
      // Epley returns w * 1.033 at r = 1, which is wrong; treat a single as itself.
      return r === 1 ? weight : weight * (1 + r / 30);
    case 'brzycki':
      return r >= 36 ? weight * 36 : (weight * 36) / (37 - r);
    case 'lombardi':
      return weight * Math.pow(r, 0.1);
    case 'oconner':
      return weight * (1 + 0.025 * r);
    case 'wathen':
      return (100 * weight) / (48.8 + 53.8 * Math.exp(-0.075 * r));
    case 'mayhew':
      return (100 * weight) / (52.2 + 41.9 * Math.exp(-0.055 * r));
    case 'lander':
      return r >= 37 ? weight * 37 : (100 * weight) / (101.3 - 2.67123 * r);
  }
}

/** Percentage of 1RM that a given rep count implies, under one formula. */
export function percentOf1RM(reps: number, formula: E1rmFormula = 'epley'): number {
  const r = Math.max(1, reps);
  switch (formula) {
    case 'epley':
      return 3000 / (30 + r);
    case 'brzycki':
      // Exact form. The widely-quoted 102.78 - 2.78r is a rounded approximation and breaks the
      // identity with Epley at exactly 10 reps.
      return (100 * (37 - r)) / 36;
    case 'lombardi':
      return 100 * Math.pow(r, -0.1);
    case 'oconner':
      return 100 / (1 + 0.025 * r);
    case 'wathen':
      return 48.8 + 53.8 * Math.exp(-0.075 * r);
    case 'mayhew':
      return 52.2 + 41.9 * Math.exp(-0.055 * r);
    case 'lander':
      return 101.3 - 2.67123 * r;
  }
}

/**
 * The shipped-elsewhere hybrid: Brzycki at 10 reps or fewer, Epley above.
 *
 * Exported ONLY so the test suite can demonstrate the bug. Four products in this market ship this
 * and it is NON-MONOTONIC: a user who goes from 75 kg x 13 to 80 kg x 7 has got stronger, and
 * their estimated max FALLS by 11.5 kg. It is also gameable in the other direction - a 20-rep set
 * at a light load sets a fake record.
 *
 * @deprecated Never use for prescription. See estimator.ts.
 */
export function brokenHybrid1RM(weight: number, reps: number): number {
  return reps <= 10 ? estimate1RM(weight, reps, 'brzycki') : estimate1RM(weight, reps, 'epley');
}

/**
 * Spread across all seven formulas at a given rep count, in percentage points of 1RM.
 *
 * Useful in the UI: showing that the classical equations disagree by ~6 points at 10 reps is a
 * better argument for the personal curve than any amount of prose.
 */
export function formulaSpread(reps: number): { min: number; max: number; spread: number } {
  const all: E1rmFormula[] = ['epley', 'brzycki', 'lombardi', 'oconner', 'wathen', 'mayhew', 'lander'];
  const values = all.map((f) => percentOf1RM(reps, f));
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, max, spread: max - min };
}

/**
 * The load-rep relationship, and the personal curve fitted on top of it.
 *
 * Source for the population prior: Nuzzo JL, Pinto MD, Nosaka K, Steele J. "Maximal number of
 * repetitions at percentages of the one repetition maximum: a meta-regression and moderator
 * analysis." Sports Medicine 54(2):303-321, 2024. doi:10.1007/s40279-023-01937-7. Open access.
 *
 * 952 reps-to-failure tests, 7,289 individuals, 452 groups, 269 studies. Multilevel mixed-effects
 * meta-regression on log mean repetitions, natural cubic spline with interior knots at 60% and
 * 80% 1RM.
 *
 * THE CENTRAL FINDING OF THIS WHOLE PROJECT lives in the `sd` column below. At 80% of 1RM the
 * predicted mean is 9.75 reps with a BETWEEN-INDIVIDUAL standard deviation of 2.51. At 60% it is
 * 19.53 with an SD of 4.37. That spread is larger than the sex effect, the age effect and the
 * training-status effect combined - none of which showed clear moderation. Two people with
 * identical 1RMs routinely differ by five or more reps at the same relative load.
 *
 * The consequence for the engine: personalise the MEASUREMENT, not the protocol. Never reason
 * from demographics.
 *
 * EXTRACTION NOTE: the standard deviations are given in the paper's text and are exact. The mean
 * point estimates are rendered only as figure images in the published PDF and were recovered by
 * cross-validated OCR. Treat the decimals as approximate.
 */

import { param } from './evidence.js';

const NUZZO: import('./evidence.js').Evidence = {
  tier: 'A',
  source: 'Nuzzo, Pinto, Nosaka & Steele 2024, Sports Medicine 54(2):303-321',
  note:
    'No 100% row: the "1 rep at 100% 1RM" constraint was explicitly tested and rejected as ' +
    'fitting poorly. Mean point estimates recovered by OCR from figure images.',
};

export type ExerciseFamily = 'general' | 'benchPress' | 'legPress';

interface RepPoint {
  readonly pct: number;
  readonly mean: number;
  readonly sd: number;
}

/** All exercises other than bench press and leg press. Back squat and lat pulldown use this. */
const GENERAL: readonly RepPoint[] = [
  { pct: 95, mean: 3.28, sd: 1.66 },
  { pct: 90, mean: 4.94, sd: 1.9 },
  { pct: 85, mean: 7.15, sd: 2.19 },
  { pct: 80, mean: 9.75, sd: 2.51 },
  { pct: 75, mean: 12.37, sd: 2.88 },
  { pct: 70, mean: 14.8, sd: 3.31 },
  { pct: 65, mean: 17.11, sd: 3.8 },
  { pct: 60, mean: 19.53, sd: 4.37 },
  { pct: 55, mean: 22.43, sd: 5.02 },
  { pct: 50, mean: 25.99, sd: 5.76 },
  { pct: 45, mean: 30.37, sd: 6.61 },
  { pct: 40, mean: 35.75, sd: 7.6 },
  { pct: 35, mean: 42.37, sd: 8.72 },
  { pct: 30, mean: 50.5, sd: 10.02 },
];

const BENCH_PRESS: readonly RepPoint[] = [
  { pct: 95, mean: 2.59, sd: 1.25 },
  { pct: 90, mean: 4.11, sd: 1.46 },
  { pct: 85, mean: 6.23, sd: 1.71 },
  { pct: 80, mean: 8.82, sd: 1.99 },
  { pct: 75, mean: 11.51, sd: 2.33 },
  { pct: 70, mean: 14.08, sd: 2.72 },
  { pct: 65, mean: 16.59, sd: 3.17 },
  { pct: 60, mean: 19.34, sd: 3.7 },
  { pct: 55, mean: 22.79, sd: 4.31 },
  { pct: 50, mean: 27.25, sd: 5.03 },
];

/** Leg press permits more reps than bench press across the whole loading spectrum. */
const LEG_PRESS: readonly RepPoint[] = [
  { pct: 95, mean: 7.04, sd: 2.63 },
  { pct: 90, mean: 8.69, sd: 3.08 },
  { pct: 85, mean: 10.69, sd: 3.62 },
  { pct: 80, mean: 13.05, sd: 4.24 },
  { pct: 75, mean: 15.79, sd: 4.98 },
  { pct: 70, mean: 18.96, sd: 5.84 },
  { pct: 65, mean: 22.59, sd: 6.85 },
  { pct: 60, mean: 26.74, sd: 8.03 },
  { pct: 55, mean: 31.47, sd: 9.42 },
  { pct: 50, mean: 36.86, sd: 11.05 },
];

const TABLES: Record<ExerciseFamily, readonly RepPoint[]> = {
  general: GENERAL,
  benchPress: BENCH_PRESS,
  legPress: LEG_PRESS,
};

/**
 * Validity window for treating a set as evidence about maximal strength.
 *
 * Outside 70-90% 1RM, self-reported effort error explodes: at 60% 1RM a called 3 RIR was
 * underestimated by 4.7 reps in young participants and 7.8 in older ones. Sets outside this
 * window still count fully as volume; they just do not update the strength estimate.
 */
export const RIR_VALIDITY = {
  minPct: param('repCurve.rirValidMinPct', 70, {
    tier: 'B',
    source: 'Zourdos et al. 2016; Halperin et al. 2022',
    note: 'RPE SD rises from 0.32 at 100% 1RM to 1.18 at 60%.',
  }, { unit: '%1RM', editable: false }),
  maxPct: param('repCurve.rirValidMaxPct', 90, {
    tier: 'B',
    source: 'Zourdos et al. 2016',
  }, { unit: '%1RM', editable: false }),
  maxReps: param('repCurve.rirValidMaxReps', 12, {
    tier: 'B',
    source: 'Halperin et al. 2022',
    note: 'Error per rep jumps from 0.06 to 0.47 above 12 reps.',
  }, { unit: 'reps', editable: false }),
} as const;

/**
 * Log-linear interpolation on the Nuzzo spline.
 *
 * Above the top table row (95% 1RM) we extrapolate the local log-slope up to 100%. The paper has
 * NO 100% row - the "1 rep at 100% 1RM" constraint was explicitly tested and rejected as fitting
 * poorly - so this region is our own extension and is Tier B at best. It predicts roughly 2.2
 * reps at a nominal 100% for the general curve, which is consistent with the paper's finding that
 * the single-rep anchor does not hold, but it means a prescribed "1RM" is a convention rather
 * than a measurement.
 */
function interpolate(table: readonly RepPoint[], pct: number, key: 'mean' | 'sd'): number {
  const first = table[0]!;
  const second = table[1]!;
  const last = table[table.length - 1]!;
  if (pct >= first.pct) {
    if (pct <= first.pct + 1e-9) return first[key];
    const slope = (Math.log(first[key]) - Math.log(second[key])) / (first.pct - second.pct);
    const capped = Math.min(pct, 100);
    return Math.exp(Math.log(first[key]) + (capped - first.pct) * slope);
  }
  if (pct <= last.pct) return last[key];
  for (let i = 0; i < table.length - 1; i += 1) {
    const hi = table[i]!;
    const lo = table[i + 1]!;
    if (pct <= hi.pct && pct >= lo.pct) {
      const t = (hi.pct - pct) / (hi.pct - lo.pct);
      // Interpolate in log space: the underlying model is a spline on log repetitions.
      return Math.exp(Math.log(hi[key]) * (1 - t) + Math.log(lo[key]) * t);
    }
  }
  return last[key];
}

/** Population mean reps to failure at a given percentage of 1RM. */
export function populationReps(pct: number, family: ExerciseFamily = 'general'): number {
  return interpolate(TABLES[family], pct, 'mean');
}

/** Between-individual SD of reps to failure at a given percentage of 1RM. */
export function populationRepsSd(pct: number, family: ExerciseFamily = 'general'): number {
  return interpolate(TABLES[family], pct, 'sd');
}

/**
 * A user's personal load-rep curve.
 *
 * Two identifiable parameters per exercise family, both estimable from ordinary training logs:
 *
 *   oneRepMax  the anchor, in the user's load units
 *   offset     log-scale rep-endurance offset; 0 reproduces the population curve exactly
 *
 * The prior on `offset` comes straight from Nuzzo's between-individual SD. At 80% 1RM, mean 9.75
 * with SD 2.51 implies roughly N(0, 0.26^2) on the log scale.
 */
export interface PersonalCurve {
  readonly oneRepMax: number;
  readonly offset: number;
  readonly family: ExerciseFamily;
}

export const OFFSET_PRIOR_SD = param('repCurve.offsetPriorSd', 0.26, {
  tier: 'A',
  source: 'Derived from Nuzzo et al. 2024 between-individual SDs',
  note: 'log-scale. Reproduces SD 2.51 reps at 80% 1RM.',
}, { editable: false });

export function newPersonalCurve(oneRepMax: number, family: ExerciseFamily = 'general'): PersonalCurve {
  return { oneRepMax, offset: 0, family };
}

/** Predicted reps to failure for this user at a given absolute load. */
export function repsAtLoad(curve: PersonalCurve, load: number): number {
  if (curve.oneRepMax <= 0) return 0;
  const pct = (load / curve.oneRepMax) * 100;
  return Math.exp(curve.offset) * populationReps(pct, curve.family);
}

/** Predicted reps to failure at a relative load, ignoring the anchor. */
export function repsAtPercent(curve: PersonalCurve, pct: number): number {
  return Math.exp(curve.offset) * populationReps(pct, curve.family);
}

/**
 * Inverse: the load at which this user could manage exactly `reps` before failure.
 *
 * Solved by bisection on percentage of 1RM. The curve is monotone decreasing in load, so this is
 * well-behaved and converges in ~40 iterations to well under 0.01%.
 */
export function loadForReps(curve: PersonalCurve, reps: number): number {
  if (curve.oneRepMax <= 0 || reps <= 0) return 0;
  let lo = 20;
  let hi = 100;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    const predicted = repsAtPercent(curve, mid);
    if (predicted > reps) lo = mid;
    else hi = mid;
  }
  return (curve.oneRepMax * (lo + hi)) / 200;
}

/** Percentage of 1RM for a target rep count and target reps-in-reserve. */
export function percentForTarget(curve: PersonalCurve, reps: number, rir: number): number {
  const totalReps = Math.max(1, reps + Math.max(0, rir));
  const load = loadForReps(curve, totalReps);
  return curve.oneRepMax > 0 ? (load / curve.oneRepMax) * 100 : 0;
}

/**
 * Update the personal offset from an observed set carried to a known proximity to failure.
 *
 * Conjugate Normal-Normal on the log scale. `observedTotalReps` should already be bias-corrected
 * by the Calibrator - this function takes the corrected value at face value.
 */
export function updateOffset(
  curve: PersonalCurve,
  load: number,
  observedTotalReps: number,
  opts: { observationSd?: number; priorSd?: number } = {},
): PersonalCurve {
  if (curve.oneRepMax <= 0 || observedTotalReps <= 0) return curve;
  const pct = (load / curve.oneRepMax) * 100;
  const expected = populationReps(pct, curve.family);
  if (expected <= 0) return curve;

  const observedOffset = Math.log(observedTotalReps / expected);
  const priorSd = opts.priorSd ?? OFFSET_PRIOR_SD;
  const obsSd = opts.observationSd ?? 0.22;

  const priorVar = priorSd ** 2;
  const obsVar = obsSd ** 2;
  const k = priorVar / (priorVar + obsVar);
  const next = curve.offset + k * (observedOffset - curve.offset);

  // Clamp to +/- 3 prior SDs. A single wild set should never relocate the curve.
  const bound = 3 * OFFSET_PRIOR_SD;
  return { ...curve, offset: Math.max(-bound, Math.min(bound, next)) };
}

/** Is this set inside the window where it can tell us anything about maximal strength? */
export function isValidStrengthObservation(curve: PersonalCurve, load: number, reps: number): boolean {
  if (curve.oneRepMax <= 0) return false;
  const pct = (load / curve.oneRepMax) * 100;
  return pct >= RIR_VALIDITY.minPct && pct <= RIR_VALIDITY.maxPct && reps <= RIR_VALIDITY.maxReps;
}

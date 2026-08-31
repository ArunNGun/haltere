/**
 * Volume dose-response.
 *
 * The two most important equations in the project. Everything the Allocator does is the first
 * derivative of `hypertrophyGain` divided by the minutes a set costs.
 *
 * Source: Pelland JC, Robinson ZP, Remmert JF, et al. "Methods matter: the dose-response of
 * weekly volume and frequency on resistance-training outcomes." Sports Medicine 56(2), 2026.
 * doi:10.1007/s40279-025-02344-w. Preprint SportRxiv 460 v2, OSF supplements osf.io/6z3xu.
 *
 * The paper fitted a Bayesian meta-regression over 67 studies and 2,058 participants, comparing
 * seven functional forms by BIC-approximated Bayes factor. For the VOLUME models, hypertrophy fit
 * best as a square root of weekly sets and strength as a reciprocal. (Both FREQUENCY models fit
 * best as reciprocals - a distinction that is easy to state loosely and worth preserving.)
 *
 * The posterior coefficients for the sqrt and reciprocal terms are not printed in the article.
 * The closed forms below were refitted by least squares against the published per-dose means, and
 * are verified in test/doseResponse.test.ts to within 0.11 pp (hypertrophy) and 0.05 pp
 * (strength) across the whole observed range.
 *
 * PROVENANCE WARNING: the journal article reports marginal slopes and efficiency tiers, not
 * fitted means at specific doses. The per-dose means used to fit these curves come from the
 * preprint's tabulated predictions and the OSF supplement. Re-check before publishing figures.
 */

import { param } from './evidence.js';

const PELLAND: import('./evidence.js').Evidence = {
  tier: 'A',
  source: 'Pelland et al. 2026, Sports Medicine 56(2), doi:10.1007/s40279-025-02344-w',
  note:
    'Closed forms refitted from the preprint per-dose means; max abs error 0.11 pp (hypertrophy), ' +
    '0.05 pp (strength). Few studies explored beyond ~25 fractional weekly sets, so the upper ' +
    'hypertrophy curve is weakly informed and remains compatible with a plateau or inverted U.',
};

/** g_hyp(s) = BETA * (sqrt(s+1) - 1) */
export const BETA_HYPERTROPHY = param('doseResponse.betaHypertrophy', 1.836, PELLAND, {
  unit: 'pp',
  editable: false,
});

/** g_str(s) = A - B / (s+1) */
export const STRENGTH_A = param('doseResponse.strengthA', 15.72, PELLAND, {
  unit: 'pp',
  editable: false,
});
export const STRENGTH_B = param('doseResponse.strengthB', 16.35, PELLAND, {
  unit: 'pp',
  editable: false,
});

/**
 * Smallest detectable effect size. Below this, the literature cannot distinguish a real change
 * from noise - which is why the engine refuses to fire on differences smaller than it.
 */
export const SDES = {
  hypertrophy: param('doseResponse.sdesHypertrophy', 2.05, PELLAND, { unit: 'pp', editable: false }),
  strength: param('doseResponse.sdesStrength', 3.96, PELLAND, { unit: 'pp', editable: false }),
} as const;

/**
 * Evidence ceiling on weekly volume per muscle. Not a physiological limit and explicitly not an
 * "MRV" - it is the edge of the data.
 */
export const VOLUME_EVIDENCE_CEILING = param('doseResponse.volumeCeiling', 25, {
  tier: 'B',
  source: 'Pelland et al. 2026, authors’ own caveat on data density above ~25 sets',
  note: 'Above this the curve is weakly informed. Allocation is capped here and the UI says why.',
}, { unit: 'fractional sets/muscle/week', editable: true });

/** Expected % change in muscle size over a ~12-week block at `s` fractional weekly sets. */
export function hypertrophyGain(sets: number): number {
  const s = Math.max(0, sets);
  return BETA_HYPERTROPHY * (Math.sqrt(s + 1) - 1);
}

/** Marginal adaptation from the next set, in percentage points. The Allocator's currency. */
export function hypertrophyMarginal(sets: number): number {
  const s = Math.max(0, sets);
  return BETA_HYPERTROPHY / (2 * Math.sqrt(s + 1));
}

/** Expected % change in maximal strength at `s` fractional weekly sets. */
export function strengthGain(sets: number): number {
  const s = Math.max(0, sets);
  return STRENGTH_A - STRENGTH_B / (s + 1);
}

export function strengthMarginal(sets: number): number {
  const s = Math.max(0, sets);
  return STRENGTH_B / (s + 1) ** 2;
}

/**
 * Fraction of the strength available at a reference dose that `sets` captures.
 *
 * This is what makes the hypertrophy/strength conflict tractable: strength saturates fast. Four
 * to six hard sets per week per movement pattern captures 82-88% of what thirty would, for about
 * twenty minutes of weekly budget. See the strength floor in the Allocator.
 */
export function strengthCaptureFraction(sets: number, reference = 30): number {
  const ref = strengthGain(reference);
  if (ref <= 0) return 0;
  return strengthGain(sets) / ref;
}

export type Outcome = 'hypertrophy' | 'strength';

/**
 * Would a change of this size be detectable at all?
 *
 * Sobering, and central to the product's honesty: moving a muscle from 10 to 15 weekly sets buys
 * 1.25 pp, which is below the 2.05 pp smallest detectable effect. The engine should optimise time
 * and adherence, not chase volume increments that sit inside the noise floor of the entire
 * evidence base.
 */
export function isDetectable(deltaPP: number, outcome: Outcome): boolean {
  return Math.abs(deltaPP) >= SDES[outcome];
}

/** Change in expected outcome from moving between two weekly doses. */
export function gainDelta(fromSets: number, toSets: number, outcome: Outcome = 'hypertrophy'): number {
  const f = outcome === 'hypertrophy' ? hypertrophyGain : strengthGain;
  return f(toSets) - f(fromSets);
}

/**
 * Pelland's published efficiency tiers, for labelling a dose in the UI without implying more
 * precision than exists.
 */
export function efficiencyTier(sets: number, outcome: Outcome = 'hypertrophy'):
  | 'below-minimum'
  | 'minimum-effective'
  | 'higher-efficiency'
  | 'intermediate'
  | 'lower-efficiency'
  | 'lowest-efficiency'
  | 'insufficient-data' {
  if (outcome === 'strength') {
    if (sets < 1) return 'below-minimum';
    if (sets < 2) return 'minimum-effective';
    if (sets < 3) return 'higher-efficiency';
    if (sets < 5) return 'intermediate';
    return 'lower-efficiency';
  }
  if (sets < 4) return 'below-minimum';
  if (sets < 5) return 'minimum-effective';
  if (sets <= 10) return 'higher-efficiency';
  if (sets <= 18) return 'intermediate';
  if (sets <= 29) return 'lower-efficiency';
  if (sets <= 42) return 'lowest-efficiency';
  return 'insufficient-data';
}

/**
 * The published fitted means, kept here so tests can pin the refit and so the UI can cite real
 * numbers rather than model output when it matters.
 */
export const PELLAND_FITTED = {
  hypertrophy: [
    { sets: 1, mean: 0.74, ci: [0.44, 1.01] },
    { sets: 4, mean: 2.21, ci: [1.32, 3.06] },
    { sets: 5, mean: 2.6, ci: [1.55, 3.59] },
    { sets: 10, mean: 4.18, ci: [2.49, 5.81] },
    { sets: 15, mean: 5.45, ci: [3.23, 7.58] },
    { sets: 20, mean: 6.54, ci: [3.87, 9.12] },
    { sets: 25, mean: 7.52, ci: [4.44, 10.5] },
    { sets: 30, mean: 8.41, ci: [4.96, 11.77] },
    { sets: 40, mean: 10.03, ci: [5.9, 14.07] },
  ],
  strength: [
    { sets: 1, mean: 7.59, ci: [5.73, 9.4] },
    { sets: 2, mean: 10.25 },
    { sets: 3, mean: 11.6 },
    { sets: 4, mean: 12.42 },
    { sets: 5, mean: 12.97, ci: [9.74, 16.16] },
    { sets: 10, mean: 14.23, ci: [10.67, 17.75] },
    { sets: 15, mean: 14.71, ci: [11.02, 18.35] },
    { sets: 20, mean: 14.96, ci: [11.21, 18.67] },
    { sets: 25, mean: 15.11, ci: [11.32, 18.86] },
    { sets: 30, mean: 15.21, ci: [11.4, 19.0] },
  ],
} as const;

/**
 * Frequency effects, reported as marginal slopes per additional weekly session.
 *
 * Strength is frequency-driven and volume-saturating; hypertrophy is the reverse. This asymmetry
 * is why the Allocator derives frequency from the per-session ceiling rather than prescribing it,
 * but enforces a session floor when strength is a stated goal.
 */
export const FREQUENCY_SLOPE = {
  hypertrophy: param('doseResponse.frequencyHypertrophy', 0.32, {
    tier: 'B',
    source: 'Pelland et al. 2026',
    note: '95% CrI -0.14 to 0.82; the interval spans zero. Do not lean on this.',
  }, { unit: 'pp/session', editable: false }),
  strength: param('doseResponse.frequencyStrength', 3.27, {
    tier: 'A',
    source: 'Pelland et al. 2026',
    note: '95% CrI 2.74 to 3.84, posterior probability 100%.',
  }, { unit: 'pp/session', editable: false }),
} as const;

/**
 * The Calibrator. Learning to read the user.
 *
 * Every autoregulating product in this market drives its loop purely from self-reported effort,
 * with no independent check. That is why "the AI just asks me" and "junk volume" recur identically
 * across three unrelated products with three unrelated algorithms.
 *
 * Self-reported reps-in-reserve carries a population bias of roughly one rep - people have MORE
 * left than they say - with a between-person standard deviation of 1.45 reps. That spread is
 * larger than most of the decisions being made from it.
 *
 * Sources: Halperin I, Malleron T, Har-Nir I, et al. "Accuracy in predicting repetitions to task
 * failure in resistance exercise: a scoping review and exploratory meta-analysis." Sports Medicine
 * 2022. Zourdos MC, Klemp A, Dolan C, et al. J Strength Cond Res 30(1):267-275, 2016.
 *
 * Notably: RIR accuracy shows NO effect of sex, NO effect of training experience and NO effect of
 * age across five independent datasets. Do not bucket users by demographics. Measure them.
 */

import { param } from './evidence.js';

const HALPERIN: import('./evidence.js').Evidence = {
  tier: 'A',
  source: 'Halperin et al. 2022, Sports Medicine',
  note: 'No moderation by sex, training experience or age across five datasets.',
};

/** Population prior: users underestimate their remaining reps by about one. */
export const RIR_BIAS_PRIOR_MEAN = param('calibration.rirBiasPriorMean', -1.0, HALPERIN, {
  unit: 'reps',
  editable: false,
});
export const RIR_BIAS_PRIOR_SD = param('calibration.rirBiasPriorSd', 1.45, HALPERIN, {
  unit: 'reps',
  editable: false,
});

/** Within-user noise on a single failure-set observation. */
export const RIR_OBSERVATION_SD = param('calibration.rirObservationSd', 1.2, {
  tier: 'B',
  source: 'Zourdos et al. 2016; SD of reported RIR at 8 reps / 70% 1RM was 1.2',
}, { unit: 'reps', editable: true });

/**
 * How strongly an exercise-level estimate is pulled toward the user-level estimate.
 *
 * Standard partial pooling. With no exercise-specific data the exercise estimate IS the user
 * estimate; it diverges only as evidence accumulates.
 */
export const HIERARCHY_SHRINKAGE_SD = param('calibration.hierarchyShrinkageSd', 0.7, {
  tier: 'C',
  source: 'No published value. Editorial prior.',
  note: 'Governs how fast a per-exercise bias can diverge from the user-level bias.',
}, { unit: 'reps', editable: true });

export interface NormalBelief {
  readonly mu: number;
  readonly sigma2: number;
  readonly n: number;
}

export function priorBelief(mu = RIR_BIAS_PRIOR_MEAN, sd = RIR_BIAS_PRIOR_SD): NormalBelief {
  return { mu, sigma2: sd ** 2, n: 0 };
}

/** Conjugate Normal-Normal update. */
export function updateBelief(
  prior: NormalBelief,
  observation: number,
  observationSd = RIR_OBSERVATION_SD,
): NormalBelief {
  const obsVar = observationSd ** 2;
  const k = prior.sigma2 / (prior.sigma2 + obsVar);
  return {
    mu: prior.mu + k * (observation - prior.mu),
    sigma2: (1 - k) * prior.sigma2,
    n: prior.n + 1,
  };
}

export function beliefSd(b: NormalBelief): number {
  return Math.sqrt(b.sigma2);
}

/** Context that plausibly shifts the RIR mapping. All three demonstrably do. */
export interface RirContext {
  /** Percentage of 1RM the set was performed at. */
  readonly loadPct?: number;
  /** Zero-based index of the set within the exercise. Later sets read differently. */
  readonly setIndex?: number;
}

export type LoadBand = 'heavy' | 'moderate' | 'light';

export function loadBand(pct: number | undefined): LoadBand {
  if (pct === undefined) return 'moderate';
  if (pct >= 85) return 'heavy';
  if (pct >= 70) return 'moderate';
  return 'light';
}

/**
 * Hierarchical RIR bias estimator.
 *
 * Three levels: population prior -> user -> (exercise x load band). An observation updates all
 * levels it belongs to. A query shrinks the most specific available estimate toward the more
 * general one in proportion to how little data supports it.
 */
export class RirCalibrator {
  private user: NormalBelief = priorBelief();
  private readonly byExercise = new Map<string, NormalBelief>();
  private readonly byExerciseBand = new Map<string, NormalBelief>();

  /**
   * Record a set where the user called an RIR and then continued to momentary failure.
   *
   * @param exerciseId  which exercise
   * @param calledRir   what the user said they had left
   * @param extraReps   how many reps they actually managed after saying it
   *
   * A negative observation means they underestimated their capacity, which is the population norm.
   */
  observe(exerciseId: string, calledRir: number, extraReps: number, ctx: RirContext = {}): void {
    const observation = calledRir - extraReps;
    if (!Number.isFinite(observation)) return;

    this.user = updateBelief(this.user, observation);

    const ex = this.byExercise.get(exerciseId) ?? priorBelief(this.user.mu, HIERARCHY_SHRINKAGE_SD);
    this.byExercise.set(exerciseId, updateBelief(ex, observation));

    const bandKey = `${exerciseId}::${loadBand(ctx.loadPct)}`;
    const band = this.byExerciseBand.get(bandKey) ?? priorBelief(this.user.mu, HIERARCHY_SHRINKAGE_SD);
    this.byExerciseBand.set(bandKey, updateBelief(band, observation));
  }

  /** Current best estimate of this user's RIR bias for a given exercise and context. */
  bias(exerciseId?: string, ctx: RirContext = {}): NormalBelief {
    if (exerciseId) {
      const bandKey = `${exerciseId}::${loadBand(ctx.loadPct)}`;
      const band = this.byExerciseBand.get(bandKey);
      if (band && band.n >= 3) return band;
      const ex = this.byExercise.get(exerciseId);
      if (ex && ex.n >= 2) return ex;
    }
    return this.user;
  }

  /**
   * Turn a called RIR into a corrected one.
   *
   * With zero observations this is a no-op plus the population prior, so the engine behaves like
   * a competent population-average app and diverges only as it learns.
   */
  correct(calledRir: number, exerciseId?: string, ctx: RirContext = {}): number {
    const b = this.bias(exerciseId, ctx);
    return Math.max(0, calledRir - b.mu);
  }

  /** Uncertainty on the correction, for composing observation variance in the Estimator. */
  correctionSd(exerciseId?: string, ctx: RirContext = {}): number {
    return beliefSd(this.bias(exerciseId, ctx));
  }

  /** How much evidence do we have? Drives the "we're still learning you" UI state. */
  observations(exerciseId?: string): number {
    if (exerciseId) return this.byExercise.get(exerciseId)?.n ?? 0;
    return this.user.n;
  }

  /**
   * Serialisable state. Everything in the engine must be reconstructible by replaying the log,
   * but caching the posterior avoids replaying thousands of sets on every launch.
   */
  toJSON(): CalibratorState {
    return {
      user: this.user,
      byExercise: Object.fromEntries(this.byExercise),
      byExerciseBand: Object.fromEntries(this.byExerciseBand),
    };
  }

  static fromJSON(state: CalibratorState): RirCalibrator {
    const c = new RirCalibrator();
    c.user = state.user;
    for (const [k, v] of Object.entries(state.byExercise)) c.byExercise.set(k, v);
    for (const [k, v] of Object.entries(state.byExerciseBand)) c.byExerciseBand.set(k, v);
    return c;
  }
}

export interface CalibratorState {
  readonly user: NormalBelief;
  readonly byExercise: Record<string, NormalBelief>;
  readonly byExerciseBand: Record<string, NormalBelief>;
}

/**
 * The onboarding calibration protocol.
 *
 * Six sessions in which the user calls 4 RIR then 2 RIR on one nominated exercise at 75-85% 1RM
 * and then continues to failure. In the published trial this cut mean absolute error by up to
 * 2.3 reps, with no age or experience effect on trainability.
 *
 * It is optional and skippable, and the UI must say what is lost by skipping: "Without this we'll
 * assume you're average. Most people aren't, and we'll be about one and a half reps off until
 * we've seen you train to failure a few times."
 */
export const CALIBRATION_PROTOCOL = {
  sessions: 6,
  calledRirTargets: [4, 2] as const,
  loadPctRange: [75, 85] as const,
  expectedMaeReduction: 2.3,
} as const;

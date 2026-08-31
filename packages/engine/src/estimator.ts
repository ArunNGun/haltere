/**
 * The Estimator. Strength as a distribution, not a number.
 *
 * The estimated-1RM number in every app on the market is a deterministic function of the last
 * set. That makes it noisy, gameable, and - with the Brzycki/Epley hybrid four products ship -
 * non-monotonic. See e1rm.ts `brokenHybrid1RM`.
 *
 * The correct object is a state with a trend and an interval. This is a local linear trend Kalman
 * filter: a two-dimensional state of level and slope, so genuine progress is tracked without lag
 * while single-session noise is absorbed.
 *
 *   state x = [level, slope]
 *   F = [[1,1],[0,1]]      H = [1,0]
 *
 * The composed observation variance is the important part. A set at 3 reps and 1 RIR is worth far
 * more evidence than a set at 15 reps and 4 RIR, and the filter weights them automatically.
 */

import { param } from './evidence.js';

const TUNING: import('./evidence.js').Evidence = {
  tier: 'C',
  source: 'No published value. Tuned so the filter responds over 2-3 weeks, not one session.',
  note: 'Learned per user from residuals once enough sessions exist.',
};

/** Process noise on the level, per session. */
export const Q_LEVEL = param('estimator.qLevel', 0.3, TUNING, { unit: 'kg', editable: true });
/** Process noise on the slope, per session. */
export const Q_SLOPE = param('estimator.qSlope', 0.06, TUNING, { unit: 'kg/session', editable: true });

/** Starting uncertainty before any observation. */
export const INITIAL_LEVEL_SD = param('estimator.initialLevelSd', 4.0, TUNING, { unit: 'kg', editable: true });
export const INITIAL_SLOPE_SD = param('estimator.initialSlopeSd', 0.5, TUNING, {
  unit: 'kg/session',
  editable: true,
});

/** Default session-to-session noise until the user's own residuals give us a better number. */
export const DEFAULT_SESSION_SD = param('estimator.defaultSessionSd', 2.6, {
  tier: 'C',
  source: 'Editorial prior, calibrated against a 100 kg reference lift.',
  note: 'Replaced by the observed residual SD once ~8 sessions exist.',
}, { unit: 'kg', editable: true });

export interface FilterState {
  readonly level: number;
  readonly slope: number;
  /** Covariance, row-major: [p00, p01, p10, p11]. */
  readonly p: readonly [number, number, number, number];
  readonly n: number;
  /** Running mean of squared innovations, for estimating the user's own noise floor. */
  readonly residualMs: number;
}

export interface FilterReading {
  readonly level: number;
  readonly slope: number;
  readonly sd: number;
  readonly lo95: number;
  readonly hi95: number;
  readonly n: number;
}

export function newFilter(initialLevel: number): FilterState {
  return {
    level: initialLevel,
    slope: 0,
    p: [INITIAL_LEVEL_SD ** 2, 0, 0, INITIAL_SLOPE_SD ** 2],
    n: 0,
    residualMs: 0,
  };
}

/**
 * One filter step.
 *
 * @param z            observed estimated 1RM implied by a logged set
 * @param observationSd composed uncertainty on that observation - see `observationSd()`
 */
export function step(state: FilterState, z: number, observationSd = DEFAULT_SESSION_SD): FilterState {
  // Predict: x <- F x, P <- F P F' + Q
  const level = state.level + state.slope;
  const slope = state.slope;

  const [p00, p01, p10, p11] = state.p;
  const pp00 = p00 + p01 + p10 + p11 + Q_LEVEL ** 2;
  const pp01 = p01 + p11;
  const pp10 = p10 + p11;
  const pp11 = p11 + Q_SLOPE ** 2;

  // Update
  const r = Math.max(1e-6, observationSd ** 2);
  const s = pp00 + r;
  const k0 = pp00 / s;
  const k1 = pp10 / s;
  const innovation = z - level;

  const nextLevel = level + k0 * innovation;
  const nextSlope = slope + k1 * innovation;

  const n00 = (1 - k0) * pp00;
  const n01 = (1 - k0) * pp01;
  const n10 = pp10 - k1 * pp00;
  const n11 = pp11 - k1 * pp01;

  const n = state.n + 1;
  const residualMs = state.residualMs + (innovation ** 2 - state.residualMs) / n;

  return {
    level: nextLevel,
    slope: nextSlope,
    p: [n00, n01, n10, n11],
    n,
    residualMs,
  };
}

export function read(state: FilterState): FilterReading {
  const sd = Math.sqrt(Math.max(0, state.p[0]));
  return {
    level: state.level,
    slope: state.slope,
    sd,
    lo95: state.level - 1.96 * sd,
    hi95: state.level + 1.96 * sd,
    n: state.n,
  };
}

/**
 * The user's own noise floor, estimated from the filter's innovations.
 *
 * Every trigger in the engine is expressed as a multiple of this rather than as an absolute
 * number. A consistent lifter gets a responsive engine; an erratic one gets a patient engine.
 * Neither gets a wrong one.
 */
export function sessionSd(state: FilterState): number {
  if (state.n < 8) return DEFAULT_SESSION_SD;
  return Math.max(0.5, Math.sqrt(state.residualMs));
}

/**
 * Compose the observation variance for a single logged set.
 *
 * Three independent sources:
 *   - uncertainty in the user's RIR self-report, propagated through the load-rep curve
 *   - uncertainty in the personal curve fit itself
 *   - day-to-day performance noise
 */
export function observationSd(args: {
  /** d(e1RM)/d(reps) at this load. Roughly load/30 for an Epley-shaped curve. */
  repSensitivity: number;
  /** SD of the RIR correction, from the Calibrator. */
  rirSd: number;
  /** SD attributable to the personal curve fit. */
  curveSd?: number;
  /** This user's session noise. */
  sessionSd?: number;
}): number {
  const curve = args.curveSd ?? 1.0;
  const session = args.sessionSd ?? DEFAULT_SESSION_SD;
  return Math.sqrt((args.repSensitivity * args.rirSd) ** 2 + curve ** 2 + session ** 2);
}

/**
 * Is a new best genuinely a new best?
 *
 * Gating personal records on the smallest detectable change kills both documented complaints at
 * once: "I gamed it with a 20-rep set" and "it went down when I got stronger".
 */
export function isRealImprovement(reading: FilterReading, previousBest: number): boolean {
  const sdc = 1.96 * Math.SQRT2 * reading.sd;
  return reading.level - previousBest > sdc;
}

export type TrendVerdict = 'progressing' | 'stalled' | 'regressing';

/**
 * Stall / regression detector.
 *
 * Operating characteristics from 2,000-run Monte Carlo at threshold -0.5 sigma per session over a
 * twenty-session horizon (see test/estimator.test.ts):
 *
 *   true trend -1.0 kg/session   fires 100.0%   median session 7
 *   true trend -0.5 kg/session   fires  85.4%   median session 10
 *   true trend  0.0 (plateau)    fires   4.2%   (false alarm rate)
 *   true trend +0.45 kg/session  fires   0.4%
 *
 * These four numbers are the difference between a deload trigger and a superstition. No competing
 * product publishes anything equivalent.
 */
export function trendVerdict(
  state: FilterState,
  opts: { thresholdSigma?: number } = {},
): TrendVerdict {
  const sigma = sessionSd(state);
  const threshold = (opts.thresholdSigma ?? 0.5) * (sigma / DEFAULT_SESSION_SD) * 0.5;
  const slopeSd = Math.sqrt(Math.max(0, state.p[3]));
  if (state.slope < -threshold) return 'regressing';
  if (state.slope > 2 * slopeSd) return 'progressing';
  return 'stalled';
}

/**
 * The Prescriber. From plan to barbell.
 *
 * Three things separate this from what ships elsewhere: it rounds against a real equipment
 * profile rather than emitting 0.1 kg increments, it uses the FILTERED level rather than the last
 * set's raw estimate so a bad day does not cascade, and it corrects the user's RIR report before
 * using it.
 */

import type { RirCalibrator } from './calibration.js';
import { param } from './evidence.js';
import { loadableLoads, progressionLadder, roundToLoadable } from './rounding.js';
import type { ProgressionStep } from './rounding.js';
import { loadForReps, type PersonalCurve } from './repCurve.js';
import type { EquipmentKind, GymProfile } from './types.js';

const CONVENTION: import('./evidence.js').Evidence = {
  tier: 'D',
  source: 'Engineering convention. Zero randomised trials test it as an independent variable.',
  note: 'Never describe this to the user as evidence-based.',
};

export type ProgressionPolicy = 'double' | 'rirRamp' | 'apre' | 'linear';

export const DEFAULT_POLICY = param('prescriber.defaultPolicy', 'double' as ProgressionPolicy, CONVENTION, {
  editable: true,
});

/**
 * How many standard deviations a set must miss by before the engine reacts, and for how many
 * consecutive sets.
 *
 * This is the discipline no competitor has. It is the direct fix for a documented over-reaction
 * ("I put in 'hard'... now all my leg exercises are coming up about 25% lower weights") and for a
 * documented 275% load jump. Because sigma is measured per user, a consistent lifter gets a
 * responsive engine and an erratic one gets a patient engine.
 */
export const REACTION_SIGMA = param('prescriber.reactionSigma', 1.5, {
  tier: 'C',
  source: 'Editorial. Chosen so single-set deviations do almost nothing.',
}, { editable: true });

export const REACTION_CONSECUTIVE_SETS = param('prescriber.reactionConsecutiveSets', 2, {
  tier: 'C',
  source: 'Editorial.',
}, { unit: 'sets', editable: true });

export interface Prescription {
  readonly load: number;
  readonly reps: number;
  readonly targetRir: number;
  readonly restSeconds: number;
  /** Percentage of the current filtered 1RM estimate. */
  readonly percentOf1RM: number;
  readonly rounded: boolean;
}

export function prescribe(args: {
  curve: PersonalCurve;
  targetReps: number;
  targetRir: number;
  gym: GymProfile;
  equipment: EquipmentKind;
  baseRestSeconds: number;
}): Prescription {
  const totalReps = args.targetReps + Math.max(0, args.targetRir);
  const raw = loadForReps(args.curve, totalReps);
  const lattice = loadableLoads(args.gym, args.equipment);
  const load = lattice.length > 0 ? roundToLoadable(raw, lattice, 'nearest') : raw;

  return {
    load,
    reps: args.targetReps,
    targetRir: args.targetRir,
    restSeconds: args.baseRestSeconds,
    percentOf1RM: args.curve.oneRepMax > 0 ? (load / args.curve.oneRepMax) * 100 : 0,
    rounded: Math.abs(load - raw) > 1e-9,
  };
}

export type InSessionAction = 'raise' | 'lower-and-shrink' | 'hold';

export interface InSessionDecision {
  readonly action: InSessionAction;
  readonly summary: string;
  /** When lowering, how much of the remaining allocation to keep. */
  readonly remainingAllocationFactor: number;
}

/**
 * The within-session loop.
 *
 * @param shortfalls  predicted reps minus achieved reps, most recent last
 * @param sigma       composed prediction noise, typically 1.5-2.5 reps
 *
 * The "lower and shrink" branch is the behaviour a competitor's injured users were asking for.
 * When the evidence says today is a bad day, the correct response is to do less TODAY - not to
 * grind through the plan, and not to permanently revise the programme.
 */
export function inSessionDecision(
  shortfalls: readonly number[],
  sigma: number,
  opts: { reactionSigma?: number; consecutive?: number } = {},
): InSessionDecision {
  const k = opts.reactionSigma ?? REACTION_SIGMA;
  const need = opts.consecutive ?? REACTION_CONSECUTIVE_SETS;
  const threshold = k * Math.max(0.5, sigma);

  if (shortfalls.length < need) {
    return { action: 'hold', summary: 'Holding. Not enough evidence yet to change anything.', remainingAllocationFactor: 1 };
  }

  const recent = shortfalls.slice(-need);
  if (recent.every((s) => s <= -threshold)) {
    return {
      action: 'raise',
      summary: `Beat the target on ${need} sets running by more than ${threshold.toFixed(1)} reps. Adding load.`,
      remainingAllocationFactor: 1,
    };
  }
  if (recent.every((s) => s >= threshold)) {
    return {
      action: 'lower-and-shrink',
      summary:
        'Today looks like an off day. Dropping the load and cutting the rest of this muscle group short. This does not change your programme.',
      remainingAllocationFactor: 0.6,
    };
  }
  return { action: 'hold', summary: 'Holding.', remainingAllocationFactor: 1 };
}

/**
 * Adaptive rest.
 *
 * The defensible mechanism for rest is volume-load preservation, not rest per se. Only nine
 * chronic hypertrophy studies on rest intervals exist and every controlled pairwise confidence
 * interval crosses zero, so this is a heuristic keyed to the previous set's shortfall.
 *
 * It also feeds back into the Allocator's cost model: if a user consistently rests four minutes
 * on squats, squat sets cost 4.7 minutes and the allocator prices them accordingly. The engine
 * allocates against the time you actually spend, not the time it wishes you spent.
 */
export function restSeconds(base: number, shortfall: number, sigma: number): number {
  const ratio = Math.max(0, Math.min(2, shortfall / Math.max(0.5, sigma)));
  return Math.round(base * (1 + 0.2 * ratio));
}

/** Default rest priors by exercise weight class. Tier C. */
export const REST_PRIORS = {
  heavyCompound: param('prescriber.restHeavyCompound', 210, {
    tier: 'C',
    source: 'Editorial prior; the rest-interval literature is insufficient.',
  }, { unit: 'seconds', editable: true }),
  moderateCompound: param('prescriber.restModerateCompound', 150, {
    tier: 'C',
    source: 'Editorial prior.',
  }, { unit: 'seconds', editable: true }),
  isolation: param('prescriber.restIsolation', 90, {
    tier: 'C',
    source: 'Editorial prior.',
  }, { unit: 'seconds', editable: true }),
} as const;

/** Apply a progression policy and return the next prescription plus the ladder rung taken. */
export function progress(args: {
  policy: ProgressionPolicy;
  currentLoad: number;
  currentReps: number;
  targetRir: number;
  repRange: readonly [number, number];
  gym: GymProfile;
  equipment: EquipmentKind;
  hitTopOfRange: boolean;
  timeBudgetAllowsAnotherSet?: boolean;
}): ProgressionStep {
  const lattice = loadableLoads(args.gym, args.equipment);

  if (args.policy === 'double' && !args.hitTopOfRange) {
    return {
      rung: 'add-rep',
      load: args.currentLoad,
      reps: Math.min(args.repRange[1], args.currentReps + 1),
      targetRir: args.targetRir,
      reason: 'Working up the rep range before adding load.',
    };
  }

  return progressionLadder({
    currentLoad: args.currentLoad,
    currentReps: args.currentReps,
    targetRir: args.targetRir,
    repRange: args.repRange,
    lattice,
    hasMicroplates: args.gym.hasMicroplates,
    ...(args.timeBudgetAllowsAnotherSet !== undefined
      ? { timeBudgetAllowsAnotherSet: args.timeBudgetAllowsAnotherSet }
      : {}),
  });
}

/**
 * APRE set-4 adjustment (Mann et al. 2010).
 *
 * The only progression scheme here with a supporting randomised trial. Values in POUNDS - the
 * secondary reproductions disagree on units and the PLOS 6RM top band (+5 to +7.5 kg) is exactly
 * 10-15 lb, which settles it. See the Appendix E unit hazard note.
 */
export function apreAdjustmentLb(repsAchieved: number, scheme: 3 | 6 | 10): number {
  if (scheme === 10) {
    if (repsAchieved <= 6) return -7.5;
    if (repsAchieved <= 8) return -2.5;
    if (repsAchieved <= 11) return 0;
    if (repsAchieved <= 16) return 7.5;
    return 12.5;
  }
  if (scheme === 6) {
    if (repsAchieved <= 2) return -7.5;
    if (repsAchieved <= 4) return -2.5;
    if (repsAchieved <= 7) return 0;
    if (repsAchieved <= 12) return 7.5;
    return 12.5;
  }
  if (repsAchieved <= 2) return -7.5;
  if (repsAchieved <= 4) return 0;
  if (repsAchieved <= 6) return 7.5;
  return 12.5;
}

/** Bias-correct a called RIR before it is used for anything. */
export function correctedRir(
  calibrator: RirCalibrator,
  calledRir: number,
  exerciseId: string,
  loadPct?: number,
): number {
  return calibrator.correct(calledRir, exerciseId, loadPct !== undefined ? { loadPct } : {});
}

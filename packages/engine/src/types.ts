/**
 * Shared domain types.
 *
 * Muscle identifiers use UBERON where one exists, with an FMA fallback for the ~74 muscle heads
 * UBERON lacks (biceps long/short head, the triceps heads, deltoid parts). The engine treats them
 * as opaque strings; @haltere/exercise-db owns the vocabulary.
 */

export type MuscleId = string;
export type ExerciseId = string;

/**
 * Movement pattern is a FOLK TAXONOMY. Zero peer-reviewed proposal, validation or reliability
 * data exists for it, and "Primal Pattern" is a registered trademark.
 *
 * It ships as UX - grouping in the library, the strength floor's notion of "per pattern" - and
 * the programming engine must never depend on a pattern boundary for a numeric decision.
 */
export type MovementPattern =
  | 'horizontalPush'
  | 'verticalPush'
  | 'horizontalPull'
  | 'verticalPull'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'carry'
  | 'isolation';

export type EquipmentKind =
  | 'barbell'
  | 'dumbbell'
  | 'machine'
  | 'cable'
  | 'bodyweight'
  | 'smith'
  | 'kettlebell'
  | 'band';

/**
 * One exercise as the Allocator sees it.
 *
 * `contributions` is the per-muscle fractional contribution vector. Fractional set counting
 * (direct 1.0, indirect 0.5) beat both alternatives on all four of Pelland's Bayes-factor
 * comparisons and is Tier A. But a FLAT 0.5 constant is not: it is the single most-disliked
 * number in a competitor's product ("how they assign muscles engaged with compound exercises is
 * WORTHLESS... They refuse to fix it"). Per-exercise vectors, user-editable, and shown in the UI.
 */
export interface ExerciseSlot {
  readonly id: ExerciseId;
  readonly name: string;
  readonly contributions: Readonly<Record<MuscleId, number>>;
  /** Working time plus rest, in minutes. The denominator the whole market is missing. */
  readonly minutesPerSet: number;
  readonly pattern: MovementPattern;
  readonly equipment: EquipmentKind;
  /** Can this exercise carry a heavy (<=8RM) strength set? */
  readonly heavyCapable?: boolean;
  /** Systemic fatigue cost. Defaults to 1.0 for EVERY exercise. See recovery.ts. */
  readonly systemicCost?: number;
}

/** A user's gym, as a set of achievable loads rather than a marketing checklist. */
export interface GymProfile {
  readonly id: string;
  readonly name: string;
  readonly units: 'kg' | 'lb';
  readonly barMass: number;
  /** Plate denominations available, one side. */
  readonly plates: readonly number[];
  /** How many pairs of each denomination. Undefined means unlimited. */
  readonly plateCounts?: Readonly<Record<number, number>>;
  /** Fixed dumbbell ladder, per dumbbell. */
  readonly dumbbells: readonly number[];
  /** Selectorised stack increment. */
  readonly stackIncrement: number;
  /** Add-on saddle weights for stacks. */
  readonly stackMicro?: readonly number[];
  readonly hasMicroplates: boolean;
  readonly availableEquipment: readonly EquipmentKind[];
}

export interface SetRecord {
  readonly exerciseId: ExerciseId;
  readonly load: number;
  readonly reps: number;
  /** What the user said. Uncorrected. The Calibrator owns the correction. */
  readonly calledRir: number | null;
  readonly performedAt: number;
  readonly isWarmup?: boolean;
  readonly toFailure?: boolean;
  /** Reps achieved after calling RIR, when the set was carried to failure. Feeds the Calibrator. */
  readonly extraRepsToFailure?: number;
}

export interface SessionBudget {
  readonly label: string;
  /** Minutes of working time. Not wall-clock: warm-ups and faff are the user's own. */
  readonly minutes: number;
  /** Restrict this session to certain patterns, for upper/lower or push/pull splits. */
  readonly allowedPatterns?: readonly MovementPattern[];
}

export interface UserGoals {
  /** 0 = pure strength, 1 = pure hypertrophy. A slider, not a radio button. */
  readonly hypertrophyBias: number;
  /** Per-muscle priority weights. Default 1.0. Raising one shows the trade. */
  readonly muscleWeights: Readonly<Record<MuscleId, number>>;
  /** Exercises the user has pinned. The Allocator may not rotate these. */
  readonly lockedExercises: readonly ExerciseId[];
  /** Exercises to exclude entirely. */
  readonly excludedExercises: readonly ExerciseId[];
}

export function defaultGoals(): UserGoals {
  return {
    hypertrophyBias: 0.7,
    muscleWeights: {},
    lockedExercises: [],
    excludedExercises: [],
  };
}

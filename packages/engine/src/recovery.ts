/**
 * Recovery debt and deload logic.
 *
 * Deliberately simple, deliberately labelled, and deliberately NOT a fitted fitness-fatigue model.
 *
 * The Banister impulse-response model is the obvious thing to reach for and it is a trap. The
 * four-parameter systemic version is already non-identifiable: Hellard 2006 obtained 95% CIs of
 * 26 to 42 DAYS on its derived parameters and called their interpretation "worthless". Marchal
 * 2025 found no likelihood optimum in six of seven athletes, and - decisively - that adding the
 * fatigue term improved in-sample fit but WORSENED cross-validated fit. A per-muscle version
 * would need forty-plus parameters against one noisy observation per muscle per session.
 *
 * So: fixed-parameter exponential decay, every multiplicative default at 1.0, learnable from the
 * user's own observed performance decrement.
 */

import { param } from './evidence.js';
import type { MuscleId } from './types.js';

const NO_PUBLISHED_VALUE: import('./evidence.js').Evidence = {
  tier: 'C',
  source: 'No validated per-exercise fatigue cost exists. "Stimulus-to-fatigue ratio" has zero academic footprint.',
  note: 'Defaults to 1.0 for every exercise and is learned, not asserted.',
};

/** Default decay time constant. */
export const TAU_DEFAULT = param('recovery.tauHours', 48, NO_PUBLISHED_VALUE, {
  unit: 'hours',
  editable: true,
});

/** Prime movers in high-volume compound work recover more slowly. */
export const TAU_PRIME_MOVER = param('recovery.tauPrimeMoverHours', 72, {
  tier: 'B',
  source: 'Ferreira et al. 2017, Muscle & Nerve 56(5):963-967',
  note: 'Pectoralis major peak torque depressed 72h and total work 96h after 8 sets of bench to failure.',
}, { unit: 'hours', editable: true });

/** Debt above which a muscle should not be trained again. */
export const DEBT_THRESHOLD = param('recovery.debtThreshold', 6, NO_PUBLISHED_VALUE, {
  editable: true,
});

/**
 * Proximity-to-failure multiplier on fatigue cost.
 *
 * The ONE part of this model with a real evidential basis. Moran-Navarro et al. 2017 compared
 * three protocols at 75% 1RM in ten highly trained men:
 *
 *   3x5 of a 10RM  (~5 RIR, 30 reps)  CMJ and velocity recovered by 6h
 *   6x5 of a 10RM  (~5 RIR, 60 reps)  CMJ recovered by 6h
 *   3x10 to failure ( 0 RIR, 60 reps) velocity 48h, CMJ 72h
 *
 * The middle and bottom rows are volume-matched. The only difference is proximity to failure, and
 * it is worth 42 to 66 hours of recovery. Failure is a purchase, not a virtue.
 */
export function failureMultiplier(rir: number): number {
  if (rir >= 4) return 1.0;
  if (rir >= 2) return 1.3;
  if (rir >= 1) return 1.7;
  return 2.4;
}

export interface FatigueEvent {
  readonly at: number;
  readonly muscle: MuscleId;
  readonly sets: number;
  readonly rir: number;
  /** Per-exercise, per-muscle cost. Defaults to 1.0. */
  readonly exerciseCost?: number;
  readonly isPrimeMover?: boolean;
}

export class RecoveryModel {
  private readonly events: FatigueEvent[] = [];

  constructor(private readonly tauOverrides: Readonly<Record<MuscleId, number>> = {}) {}

  accrue(event: FatigueEvent): void {
    this.events.push(event);
  }

  private tauFor(event: FatigueEvent): number {
    return (
      this.tauOverrides[event.muscle] ?? (event.isPrimeMover ? TAU_PRIME_MOVER : TAU_DEFAULT)
    );
  }

  /** Accumulated recovery debt for a muscle at a point in time. */
  debt(muscle: MuscleId, at: number): number {
    let total = 0;
    for (const e of this.events) {
      if (e.muscle !== muscle || e.at > at) continue;
      const hours = (at - e.at) / 3_600_000;
      const cost = e.sets * (e.exerciseCost ?? 1.0) * failureMultiplier(e.rir);
      total += cost * Math.exp(-hours / this.tauFor(e));
    }
    return total;
  }

  /** Constraint C5 in the Allocator. */
  isReady(muscle: MuscleId, at: number, threshold = DEBT_THRESHOLD): boolean {
    return this.debt(muscle, at) < threshold;
  }

  /** Which muscles the Allocator must skip for a session at time `at`. */
  blockedAt(muscles: readonly MuscleId[], at: number, threshold = DEBT_THRESHOLD): MuscleId[] {
    return muscles.filter((m) => !this.isReady(m, at, threshold));
  }

  /** When will this muscle next be ready? */
  readyAt(muscle: MuscleId, from: number, threshold = DEBT_THRESHOLD): number {
    if (this.isReady(muscle, from, threshold)) return from;
    for (let h = 1; h <= 168; h += 1) {
      const t = from + h * 3_600_000;
      if (this.isReady(muscle, t, threshold)) return t;
    }
    return from + 168 * 3_600_000;
  }

  prune(before: number): void {
    for (let i = this.events.length - 1; i >= 0; i -= 1) {
      if (this.events[i]!.at < before) this.events.splice(i, 1);
    }
  }
}

export interface DeloadSignals {
  /** Filtered e1RM slope per session, per key lift. */
  readonly slopes: readonly number[];
  /** This user's session noise, for scaling the threshold. */
  readonly sessionSd: number;
  /** How many of the last seven planned sessions had the debt constraint bind. */
  readonly debtBoundSessions: number;
  /** Weeks since the last deload. */
  readonly weeksSinceDeload: number;
}

export interface DeloadDecision {
  readonly trigger: boolean;
  readonly reason: 'performance' | 'debt' | 'calendar' | null;
  readonly summary: string;
}

/**
 * Performance-triggered deload, with a calendar backstop.
 *
 * This makes Haltere the second product in the market with a performance-triggered deload, and
 * the first with published detector operating characteristics (see estimator.ts).
 */
export function deloadTrigger(signals: DeloadSignals): DeloadDecision {
  const threshold = -0.5 * (signals.sessionSd / 2.6) * 0.5;
  const declining = signals.slopes.filter((s) => s < threshold).length;

  if (declining >= 2) {
    return {
      trigger: true,
      reason: 'performance',
      summary: `${declining} key lifts are trending down across repeated exposures. That is past the point where it reads as noise.`,
    };
  }
  if (signals.debtBoundSessions >= 3) {
    return {
      trigger: true,
      reason: 'debt',
      summary: `Recovery has limited your plan in ${signals.debtBoundSessions} of the last 7 sessions. Clearing accumulated fatigue is now the cheapest way forward.`,
    };
  }
  if (signals.weeksSinceDeload >= 7) {
    return {
      trigger: true,
      reason: 'calendar',
      summary: 'Seven weeks since your last deload. This one is a backstop, not a diagnosis - nothing in your numbers looks wrong.',
    };
  }
  return { trigger: false, reason: null, summary: 'No deload indicated.' };
}

/**
 * Bell et al. 2022, from interviews with coaches averaging 10.9 years at national standard.
 *
 * And the app should say the honest thing while it does it: this is not resensitisation. Coleman
 * et al. 2024 found continuous training slightly BETTER for strength than a week off (posterior
 * probability 0.851 for 1RM squat). Deloads are fatigue and schedule management.
 */
export const DELOAD_PRESCRIPTION = {
  durationDays: [5, 7] as const,
  setReduction: 0.4,
  addedRir: 2,
  loadChange: 0,
  frequencyChange: 0,
  shape: 'step' as const,
  honestNote:
    "This isn't about resensitising your muscles - the evidence doesn't support that idea, and one trial found continuous training slightly better for strength. It's about clearing accumulated fatigue so the next block starts from a real baseline.",
} as const;

/**
 * Maintenance dose.
 *
 * Spiering et al. 2021: in younger adults, one session per week and one set per exercise preserves
 * strength and muscle size for up to 32 weeks, PROVIDED relative load is maintained. Older adults
 * need roughly two sessions and two to three sets.
 *
 * One of the highest-value, lowest-effort features available, because it addresses the single most
 * common reason people abandon a training app: they missed a week and the plan stopped making
 * sense. It must not treat the interruption as a failure or reset any progress.
 */
export const MAINTENANCE_DOSE = param('recovery.maintenanceSetsPerExercise', 1, {
  tier: 'A',
  source: 'Spiering BA, Mujika I, Sharp MA, Foulis SA. J Strength Cond Res 35(5):1449-1458, 2021',
  note: 'Relative load MUST be maintained. Cutting load defeats the entire effect.',
}, { unit: 'sets/exercise/week', editable: false });

export const MAINTENANCE_SESSIONS_PER_WEEK = param('recovery.maintenanceSessions', 1, {
  tier: 'A',
  source: 'Spiering et al. 2021',
  note: 'Older populations need 2 sessions and 2-3 sets.',
}, { unit: 'sessions/week', editable: true });

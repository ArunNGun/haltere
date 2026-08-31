/**
 * The Allocator. The core contribution.
 *
 * Every autoregulating product in this market asks: "how much volume can this person recover
 * from?" That question depends on a construct with no identifiable published validation, is
 * answerable only by self-report, and produces open-loop ratcheting. Three paid apps do exactly
 * this and all three have the identical top complaint.
 *
 * Haltere asks a different question: given a fixed budget of time and recoverable capacity, WHERE
 * DOES THE NEXT SET BUY THE MOST ADAPTATION? That question has an answer, because a fitted
 * dose-response function now exists.
 *
 *   maximise   U(s) = sum_m  w_m * g(s_m)
 *   subject to C1  time budget per session          <- nobody else asks for this
 *              C2  per-muscle per-session ceiling
 *              C3  per-muscle weekly evidence ceiling
 *              C4  per-exercise per-session cap
 *              C5  recovery debt (see recovery.ts)
 *              C6  equipment availability
 *              C7  locked exercises are fixed
 *              C8  strength floor when strength is a goal
 *
 * g is concave and separable and the budget is a single linear constraint, so greedy assignment
 * by marginal value per minute is optimal for the continuous relaxation and near-optimal for the
 * integer problem. It runs in microseconds. There is no need for a solver, a service, or a model.
 */

import {
  hypertrophyMarginal,
  hypertrophyGain,
  VOLUME_EVIDENCE_CEILING,
  strengthCaptureFraction,
} from './doseResponse.js';
import { param } from './evidence.js';
import { Ledger } from './ledger.js';
import type { ExerciseId, ExerciseSlot, MovementPattern, MuscleId, SessionBudget, UserGoals } from './types.js';

const EDITORIAL: import('./evidence.js').Evidence = {
  tier: 'C',
  source: 'No published value. Editorial prior, user-editable, learnable.',
};

/**
 * Intra-exercise stimulus decay within a session.
 *
 * The k-th set of the same exercise contributes rho^(k-1). The justification is mechanical rather
 * than physiological: reps and load demonstrably fall across successive sets of the same exercise
 * (Rodriguez-Rosell 2020 measured 8.3 reps on set one at 70% 1RM falling to a mean of 6.6 across
 * all sets), so later sets carry less mechanical tension for the same nominal set count.
 *
 * THIS IS A LABELLED PRIOR, NOT A FINDING. It is also load-bearing: without it the greedy
 * degenerates into 30 weekly sets of chest-supported row, because a row touching four muscles
 * keeps its value-per-minute high long after any individual muscle has saturated.
 */
export const INTRA_EXERCISE_DECAY = param('allocator.intraExerciseDecay', 0.88, EDITORIAL, {
  editable: true,
});

/** Per-exercise cap within one session. Prevents multi-muscle exercises monopolising allocation. */
export const MAX_SETS_PER_EXERCISE = param('allocator.maxSetsPerExercise', 5, EDITORIAL, {
  unit: 'sets/session',
  editable: true,
});

/** Per-muscle ceiling within one session, in fractional sets. */
export const MAX_PER_MUSCLE_SESSION = param('allocator.maxPerMuscleSession', 11, {
  tier: 'C',
  source: 'Krieger, via Alpha Progression. A preprint exists (Remmert) but nothing conclusive.',
}, { unit: 'fractional sets', editable: true });

/** Stop adding sets once the best remaining one is worth less than this per minute. */
export const EFFICIENCY_FLOOR = param('allocator.efficiencyFloor', 0.045, EDITORIAL, {
  unit: 'pp/min',
  editable: true,
});

/** Weekly total sets may not rise more than this fraction week-on-week. Anti-ratchet guardrail. */
export const MAX_WEEKLY_GROWTH = param('allocator.maxWeeklyGrowth', 0.2, {
  tier: 'C',
  source: 'Guardrail against the documented open-loop ratchet failure mode.',
}, { editable: true });

/** Hard sets per week per movement pattern reserved for strength when it is a goal. */
export const STRENGTH_FLOOR_SETS = param('allocator.strengthFloorSets', 4, {
  tier: 'B',
  source: 'Pelland et al. 2026 strength dose-response',
  note: 'Four sets captures ~82% of the strength available at thirty, for ~20 min of weekly budget.',
}, { unit: 'sets/week/pattern', editable: true });

export interface AllocatorConfig {
  readonly slots: readonly ExerciseSlot[];
  readonly sessions: readonly SessionBudget[];
  readonly goals: UserGoals;
  /** Muscles the recovery model says are not ready. Keyed by session index. */
  readonly blockedMuscles?: readonly (readonly MuscleId[])[];
  /** Last week's total set count, for the anti-ratchet guardrail. */
  readonly previousWeeklySets?: number;
  readonly overrides?: Partial<{
    intraExerciseDecay: number;
    maxSetsPerExercise: number;
    maxPerMuscleSession: number;
    maxPerMuscleWeek: number;
    efficiencyFloor: number;
  }>;
}

export interface SessionPlan {
  readonly label: string;
  readonly minutesUsed: number;
  readonly minutesBudget: number;
  /** Sets per exercise, in the order the greedy picked them. */
  readonly sets: readonly { exerciseId: ExerciseId; name: string; sets: number }[];
  readonly perMuscle: Readonly<Record<MuscleId, number>>;
}

export interface WeekPlan {
  readonly sessions: readonly SessionPlan[];
  readonly perMuscle: Readonly<Record<MuscleId, number>>;
  readonly totalSets: number;
  readonly minutesUsed: number;
  /** Expected 12-week size change, summed across muscles. Not a promise; a comparison unit. */
  readonly expectedGain: number;
  /** Max minus min marginal value across muscles. The signature of a solved allocation. */
  readonly marginalSpread: number;
  readonly ledger: Ledger;
}

function weightFor(goals: UserGoals, muscle: MuscleId): number {
  return goals.muscleWeights[muscle] ?? 1.0;
}

/**
 * Solve one training week.
 *
 * Deterministic. Same inputs, same plan. That is a feature: users should be able to see why the
 * plan changed, and "the model felt like it" is not an answer.
 */
export function planWeek(config: AllocatorConfig): WeekPlan {
  const o = config.overrides ?? {};
  const rho = o.intraExerciseDecay ?? INTRA_EXERCISE_DECAY;
  const maxPerExercise = o.maxSetsPerExercise ?? MAX_SETS_PER_EXERCISE;
  const maxPerMuscleSession = o.maxPerMuscleSession ?? MAX_PER_MUSCLE_SESSION;
  const maxPerMuscleWeek = o.maxPerMuscleWeek ?? VOLUME_EVIDENCE_CEILING;
  const floor = o.efficiencyFloor ?? EFFICIENCY_FLOOR;

  const ledger = new Ledger();
  const week: Record<MuscleId, number> = {};
  const sessions: SessionPlan[] = [];

  const excluded = new Set(config.goals.excludedExercises);
  const usable = config.slots.filter((s) => !excluded.has(s.id));

  let totalSets = 0;
  let totalMinutes = 0;

  const setCap =
    config.previousWeeklySets !== undefined
      ? Math.ceil(config.previousWeeklySets * (1 + MAX_WEEKLY_GROWTH))
      : Number.POSITIVE_INFINITY;

  for (const [sessionIndex, session] of config.sessions.entries()) {
    const blocked = new Set(config.blockedMuscles?.[sessionIndex] ?? []);
    const perMuscle: Record<MuscleId, number> = {};
    const counts = new Map<ExerciseId, number>();
    const order: ExerciseId[] = [];
    let spent = 0;

    const candidates = usable.filter((s) => {
      if (session.allowedPatterns && !session.allowedPatterns.includes(s.pattern)) return false;
      if (Object.keys(s.contributions).some((m) => blocked.has(m))) return false;
      return true;
    });

    for (;;) {
      if (totalSets >= setCap) {
        ledger.record({
          scope: 'week',
          decision: 'constraint_relaxed',
          subject: { sessionLabel: session.label },
          inputs: { cap: setCap, previous: config.previousWeeklySets ?? 0 },
          rule: 'allocator.maxWeeklyGrowth',
          summary: `Stopped adding sets: the week is already ${Math.round(MAX_WEEKLY_GROWTH * 100)}% up on last week, which is as fast as we let volume climb.`,
          evidence: { tier: 'C', source: 'Anti-ratchet guardrail' },
          confidence: 'high',
          reversible: true,
        });
        break;
      }

      let best: { slot: ExerciseSlot; ratio: number; gain: number } | null = null;
      let runnerUp: { slot: ExerciseSlot; ratio: number } | null = null;

      for (const slot of candidates) {
        if (spent + slot.minutesPerSet > session.minutes) continue;

        const k = counts.get(slot.id) ?? 0;
        if (k >= maxPerExercise) continue;

        const wouldExceedSession = Object.entries(slot.contributions).some(
          ([m, c]) => (perMuscle[m] ?? 0) + c > maxPerMuscleSession,
        );
        if (wouldExceedSession) continue;

        const wouldExceedWeek = Object.entries(slot.contributions).some(
          ([m, c]) => (week[m] ?? 0) + c > maxPerMuscleWeek,
        );
        if (wouldExceedWeek) continue;

        const decay = Math.pow(rho, k);
        let gain = 0;
        for (const [m, c] of Object.entries(slot.contributions)) {
          gain += weightFor(config.goals, m) * hypertrophyMarginal(week[m] ?? 0) * c;
        }
        gain *= decay;
        const ratio = gain / slot.minutesPerSet;

        if (!best || ratio > best.ratio) {
          if (best) runnerUp = { slot: best.slot, ratio: best.ratio };
          best = { slot, ratio, gain };
        } else if (!runnerUp || ratio > runnerUp.ratio) {
          runnerUp = { slot, ratio };
        }
      }

      if (!best || best.ratio <= floor) break;

      const { slot, ratio, gain } = best;
      for (const [m, c] of Object.entries(slot.contributions)) {
        perMuscle[m] = (perMuscle[m] ?? 0) + c;
        week[m] = (week[m] ?? 0) + c;
      }
      const k = counts.get(slot.id) ?? 0;
      if (k === 0) order.push(slot.id);
      counts.set(slot.id, k + 1);
      spent += slot.minutesPerSet;
      totalSets += 1;

      const primary = Object.entries(slot.contributions).sort((a, b) => b[1] - a[1])[0];
      ledger.record({
        scope: 'session',
        decision: 'added_set',
        subject: { exerciseId: slot.id, sessionLabel: session.label, ...(primary ? { muscle: primary[0] } : {}) },
        inputs: {
          setNumber: k + 1,
          marginalPP: Number(gain.toFixed(4)),
          costMin: slot.minutesPerSet,
          valuePerMin: Number(ratio.toFixed(4)),
          minutesRemaining: Number((session.minutes - spent).toFixed(1)),
        },
        rule: 'allocator.marginalValuePerMinute',
        ...(runnerUp
          ? {
              alternative: { exerciseId: runnerUp.slot.id, valuePerMin: Number(runnerUp.ratio.toFixed(4)) },
              whyNot: `${runnerUp.slot.name} was worth ${runnerUp.ratio.toFixed(3)} per minute against ${ratio.toFixed(3)}.`,
            }
          : {}),
        summary: `Added set ${k + 1} of ${slot.name} (${ratio.toFixed(3)} points per minute).`,
        evidence: { tier: 'A', source: 'Pelland et al. 2026, Sports Med 56(2)' },
        confidence: 'high',
        reversible: true,
      });
    }

    totalMinutes += spent;
    sessions.push({
      label: session.label,
      minutesUsed: Number(spent.toFixed(1)),
      minutesBudget: session.minutes,
      sets: order.map((id) => ({
        exerciseId: id,
        name: usable.find((s) => s.id === id)?.name ?? id,
        sets: counts.get(id) ?? 0,
      })),
      perMuscle,
    });
  }

  const marginals = Object.values(week).map((v) => hypertrophyMarginal(v));
  const marginalSpread = marginals.length > 0 ? Math.max(...marginals) - Math.min(...marginals) : 0;
  const expectedGain = Object.entries(week).reduce(
    (acc, [m, v]) => acc + weightFor(config.goals, m) * hypertrophyGain(v),
    0,
  );

  return {
    sessions,
    perMuscle: week,
    totalSets,
    minutesUsed: Number(totalMinutes.toFixed(1)),
    expectedGain: Number(expectedGain.toFixed(2)),
    marginalSpread: Number(marginalSpread.toFixed(4)),
    ledger,
  };
}

/**
 * The strength floor.
 *
 * Reserved before the hypertrophy allocator runs. This is what resolves the hypertrophy/strength
 * conflict that broke a competitor's powerbuilding mode - a user diagnosed it exactly: "they
 * clearly did not think through how the MEV for hypertrophy and strength is a lot different".
 *
 * They have different SHAPES. Strength saturates fast and is frequency-driven; hypertrophy
 * accumulates slowly and is volume-driven. So the floor is cheap.
 */
export function strengthFloor(args: {
  slots: readonly ExerciseSlot[];
  patterns: readonly MovementPattern[];
  setsPerPattern?: number;
}): { exerciseId: ExerciseId; sets: number; minutes: number; capturedFraction: number }[] {
  const sets = args.setsPerPattern ?? STRENGTH_FLOOR_SETS;
  const out: { exerciseId: ExerciseId; sets: number; minutes: number; capturedFraction: number }[] = [];
  for (const pattern of args.patterns) {
    const candidate = args.slots
      .filter((s) => s.pattern === pattern && s.heavyCapable !== false)
      .sort((a, b) => b.minutesPerSet - a.minutesPerSet)[0];
    if (!candidate) continue;
    out.push({
      exerciseId: candidate.id,
      sets,
      minutes: Number((candidate.minutesPerSet * sets).toFixed(1)),
      capturedFraction: Number(strengthCaptureFraction(sets).toFixed(3)),
    });
  }
  return out;
}

/**
 * Budget sensitivity. Arguably the single most valuable screen in the app.
 *
 * No competitor can produce this, because none of them has a model relating time to outcome. It
 * lets a user choose a schedule with the trade-off visible rather than aspirational.
 */
export function budgetSensitivity(
  base: Omit<AllocatorConfig, 'sessions'>,
  options: readonly { sessionsPerWeek: number; minutesPerSession: number; allowedPatterns?: readonly MovementPattern[][] }[],
): { sessionsPerWeek: number; minutesPerSession: number; totalSets: number; expectedGain: number; gainPerHour: number }[] {
  return options.map((opt) => {
    const sessions: SessionBudget[] = Array.from({ length: opt.sessionsPerWeek }, (_, i) => ({
      label: `S${i + 1}`,
      minutes: opt.minutesPerSession,
      ...(opt.allowedPatterns?.[i % opt.allowedPatterns.length]
        ? { allowedPatterns: opt.allowedPatterns[i % opt.allowedPatterns.length]! }
        : {}),
    }));
    const plan = planWeek({ ...base, sessions });
    const hours = plan.minutesUsed / 60;
    return {
      sessionsPerWeek: opt.sessionsPerWeek,
      minutesPerSession: opt.minutesPerSession,
      totalSets: plan.totalSets,
      expectedGain: plan.expectedGain,
      gainPerHour: hours > 0 ? Number((plan.expectedGain / hours).toFixed(2)) : 0,
    };
  });
}

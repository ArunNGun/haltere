import { describe, expect, it } from 'vitest';
import {
  MAX_PER_MUSCLE_SESSION,
  MAX_SETS_PER_EXERCISE,
  budgetSensitivity,
  planWeek,
  strengthFloor,
} from '../src/allocator.js';
import { VOLUME_EVIDENCE_CEILING, hypertrophyMarginal } from '../src/doseResponse.js';
import { defaultGoals } from '../src/types.js';
import type { SessionBudget } from '../src/types.js';
import { LOWER, SLOTS, UPPER } from './fixtures.js';

const FOUR_BY_SIXTY: SessionBudget[] = [
  { label: 'Mon Upper', minutes: 60, allowedPatterns: UPPER },
  { label: 'Tue Lower', minutes: 60, allowedPatterns: LOWER },
  { label: 'Thu Upper', minutes: 60, allowedPatterns: UPPER },
  { label: 'Fri Lower', minutes: 60, allowedPatterns: LOWER },
];

function plan(sessions = FOUR_BY_SIXTY, goals = defaultGoals()) {
  return planWeek({ slots: SLOTS, sessions, goals });
}

describe('the allocator respects its budget', () => {
  it('never exceeds any session time budget', () => {
    const p = plan();
    for (const s of p.sessions) {
      expect(s.minutesUsed).toBeLessThanOrEqual(s.minutesBudget + 1e-6);
    }
  });

  it('uses most of the budget it is given', () => {
    const p = plan();
    for (const s of p.sessions) {
      expect(s.minutesUsed).toBeGreaterThan(s.minutesBudget * 0.85);
    }
  });

  it('produces more total work when given more time', () => {
    const short = planWeek({
      slots: SLOTS,
      sessions: FOUR_BY_SIXTY.map((s) => ({ ...s, minutes: 40 })),
      goals: defaultGoals(),
    });
    const long = plan();
    expect(long.totalSets).toBeGreaterThan(short.totalSets);
    expect(long.expectedGain).toBeGreaterThan(short.expectedGain);
  });
});

describe('the allocator respects its constraints', () => {
  it('never exceeds the weekly evidence ceiling for any muscle', () => {
    const p = plan();
    for (const v of Object.values(p.perMuscle)) {
      expect(v).toBeLessThanOrEqual(VOLUME_EVIDENCE_CEILING + 1e-9);
    }
  });

  it('never exceeds the per-muscle per-session ceiling', () => {
    const p = plan();
    for (const s of p.sessions) {
      for (const v of Object.values(s.perMuscle)) {
        expect(v).toBeLessThanOrEqual(MAX_PER_MUSCLE_SESSION + 1e-9);
      }
    }
  });

  it('never exceeds the per-exercise cap within a session', () => {
    const p = plan();
    for (const s of p.sessions) {
      for (const e of s.sets) {
        expect(e.sets).toBeLessThanOrEqual(MAX_SETS_PER_EXERCISE);
      }
    }
  });

  it('excludes what the user excluded', () => {
    const goals = { ...defaultGoals(), excludedExercises: ['back-squat', 'bb-bench'] };
    const p = plan(FOUR_BY_SIXTY, goals);
    const used = p.sessions.flatMap((s) => s.sets.map((e) => e.exerciseId));
    expect(used).not.toContain('back-squat');
    expect(used).not.toContain('bb-bench');
  });

  it('honours session pattern restrictions', () => {
    const p = plan();
    const lower = p.sessions[1]!;
    const patterns = lower.sets.map((e) => SLOTS.find((s) => s.id === e.exerciseId)!.pattern);
    for (const pat of patterns) {
      expect(LOWER as readonly string[]).toContain(pat);
    }
  });

  it('skips muscles the recovery model has blocked', () => {
    const p = planWeek({
      slots: SLOTS,
      sessions: FOUR_BY_SIXTY,
      goals: defaultGoals(),
      blockedMuscles: [['chest'], [], [], []],
    });
    const monday = p.sessions[0]!;
    expect(monday.perMuscle['chest'] ?? 0).toBe(0);
  });

  it('applies the anti-ratchet growth cap', () => {
    const p = planWeek({
      slots: SLOTS,
      sessions: FOUR_BY_SIXTY,
      goals: defaultGoals(),
      previousWeeklySets: 40,
    });
    expect(p.totalSets).toBeLessThanOrEqual(Math.ceil(40 * 1.2));
  });
});

describe('the allocator does not degenerate', () => {
  /**
   * Without the per-exercise cap and the intra-exercise decay, the naive greedy prescribes ~30
   * weekly sets of chest-supported row, because a row touching four muscles keeps its
   * value-per-minute high long after any individual muscle has saturated. Documented in the
   * design document as a real failure mode of the elegant version.
   */
  it('spreads work across many exercises rather than monopolising one', () => {
    const p = plan();
    const perExercise = new Map<string, number>();
    for (const s of p.sessions) {
      for (const e of s.sets) perExercise.set(e.exerciseId, (perExercise.get(e.exerciseId) ?? 0) + e.sets);
    }
    const maxOne = Math.max(...perExercise.values());
    expect(maxOne).toBeLessThanOrEqual(MAX_SETS_PER_EXERCISE * FOUR_BY_SIXTY.length);
    expect(perExercise.size).toBeGreaterThanOrEqual(8);
  });

  it('lands every muscle inside the evidence-supported band', () => {
    const p = plan();
    const values = Object.values(p.perMuscle);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...values)).toBeLessThanOrEqual(VOLUME_EVIDENCE_CEILING);
  });

  it('equalises marginal value across muscles - the signature of a solved allocation', () => {
    const p = plan();
    expect(p.marginalSpread).toBeLessThan(0.15);
  });
});

describe('user priorities', () => {
  it('moves volume toward prioritised muscles and shows the trade', () => {
    const base = plan();
    const prioritised = plan(FOUR_BY_SIXTY, {
      ...defaultGoals(),
      muscleWeights: { sideDelt: 1.6, biceps: 1.6 },
    });

    expect(prioritised.perMuscle['sideDelt']!).toBeGreaterThan(base.perMuscle['sideDelt']!);
    expect(prioritised.perMuscle['biceps']!).toBeGreaterThan(base.perMuscle['biceps']!);

    // Something has to pay for it. Total time is unchanged.
    expect(prioritised.minutesUsed).toBeLessThanOrEqual(base.minutesUsed + 2);
    const droppedSomething = Object.keys(base.perMuscle).some(
      (m) => (prioritised.perMuscle[m] ?? 0) < base.perMuscle[m]!,
    );
    expect(droppedSomething).toBe(true);
  });
});

describe('the ledger', () => {
  it('records a reason for every set it adds', () => {
    const p = plan();
    const added = p.ledger.all().filter((e) => e.decision === 'added_set');
    expect(added.length).toBe(p.totalSets);
    for (const e of added) {
      expect(e.summary.length).toBeGreaterThan(10);
      expect(e.rule).toBe('allocator.marginalValuePerMinute');
      expect(e.inputs['valuePerMin']).toBeTypeOf('number');
      expect(e.evidence.tier).toBe('A');
      expect(e.reversible).toBe(true);
      expect(e.engineVersion).toBeTruthy();
    }
  });

  it('produces a readable weekly digest', () => {
    const digest = plan().ledger.digest();
    expect(digest.length).toBeGreaterThan(0);
    expect(digest[0]).toMatch(/Added set/);
  });
});

describe('budget sensitivity', () => {
  it('is monotone in time and shows diminishing returns per hour', () => {
    const rows = budgetSensitivity(
      { slots: SLOTS, goals: defaultGoals() },
      [
        { sessionsPerWeek: 3, minutesPerSession: 45, allowedPatterns: [UPPER as unknown as never, LOWER as unknown as never] },
        { sessionsPerWeek: 4, minutesPerSession: 60, allowedPatterns: [UPPER as unknown as never, LOWER as unknown as never] },
        { sessionsPerWeek: 6, minutesPerSession: 60, allowedPatterns: [UPPER as unknown as never, LOWER as unknown as never] },
      ],
    );

    expect(rows[0]!.expectedGain).toBeLessThan(rows[1]!.expectedGain);
    expect(rows[1]!.expectedGain).toBeLessThan(rows[2]!.expectedGain);
    // Diminishing returns: more hours, less gain per hour.
    expect(rows[0]!.gainPerHour).toBeGreaterThan(rows[2]!.gainPerHour);
  });

  it('supports the product claim that a short week captures most of a long one', () => {
    const rows = budgetSensitivity(
      { slots: SLOTS, goals: defaultGoals() },
      [
        { sessionsPerWeek: 3, minutesPerSession: 45, allowedPatterns: [UPPER as unknown as never, LOWER as unknown as never] },
        { sessionsPerWeek: 6, minutesPerSession: 60, allowedPatterns: [UPPER as unknown as never, LOWER as unknown as never] },
      ],
    );
    const fraction = rows[0]!.expectedGain / rows[1]!.expectedGain;
    const timeFraction = (3 * 45) / (6 * 60);
    expect(fraction).toBeGreaterThan(timeFraction * 1.3);
  });
});

describe('strength floor', () => {
  it('captures most of the available strength for very little time', () => {
    const floor = strengthFloor({ slots: SLOTS, patterns: ['horizontalPush', 'squat', 'hinge'] });
    expect(floor.length).toBe(3);
    for (const f of floor) {
      expect(f.capturedFraction).toBeGreaterThan(0.8);
      expect(f.minutes).toBeLessThan(20);
    }
    const totalMinutes = floor.reduce((a, f) => a + f.minutes, 0);
    expect(totalMinutes).toBeLessThan(50);
  });
});

describe('determinism', () => {
  it('gives the same plan for the same inputs', () => {
    const a = plan();
    const b = plan();
    expect(a.perMuscle).toEqual(b.perMuscle);
    expect(a.totalSets).toBe(b.totalSets);
    // The marginal value of the next set should be consistent with the plan it produced.
    for (const [m, v] of Object.entries(a.perMuscle)) {
      expect(hypertrophyMarginal(v)).toBeGreaterThan(0);
    }
  });
});

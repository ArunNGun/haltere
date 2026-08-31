import { describe, expect, it } from 'vitest';
import { planWeek, defaultGoals } from '@haltere/engine';
import { MUSCLE_BY_ID, SEED_EXERCISES, SEED_SLOTS, isShippable, toExerciseSlot } from '../src/index.js';

describe('seed catalogue integrity', () => {
  it('has unique ids and slugs', () => {
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length);
    expect(new Set(SEED_EXERCISES.map((e) => e.slug)).size).toBe(SEED_EXERCISES.length);
  });

  it('references only muscles that exist in the vocabulary', () => {
    for (const e of SEED_EXERCISES) {
      for (const m of e.muscles) {
        expect(MUSCLE_BY_ID.has(m.muscleId), `${e.id} -> ${m.muscleId}`).toBe(true);
      }
    }
  });

  it('gives every exercise exactly one or two primary movers', () => {
    for (const e of SEED_EXERCISES) {
      const primaries = e.muscles.filter((m) => m.role === 'primary_mover');
      expect(primaries.length, e.id).toBeGreaterThanOrEqual(1);
      expect(primaries.length, e.id).toBeLessThanOrEqual(2);
    }
  });

  it('uses the fractional convention: primaries 1.0, secondaries 0.5', () => {
    for (const e of SEED_EXERCISES) {
      for (const m of e.muscles) {
        if (m.role === 'primary_mover') expect(m.volumeContribution, e.id).toBe(1.0);
        else expect(m.volumeContribution, e.id).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('defaults systemic cost to 1.0 everywhere, because no validated value exists', () => {
    for (const e of SEED_EXERCISES) {
      expect(e.cost.systemicCost, e.id).toBe(1.0);
    }
  });

  it('grades every muscle involvement honestly', () => {
    for (const e of SEED_EXERCISES) {
      for (const m of e.muscles) {
        expect(['editorial', 'biomechanical', 'meta_analysis', 'direct_rct']).toContain(m.evidence);
      }
    }
  });

  it('ships nothing that lacks required attribution', () => {
    for (const e of SEED_EXERCISES) {
      expect(isShippable(e), e.id).toBe(true);
    }
  });

  it('has no emg field, on purpose', () => {
    for (const e of SEED_EXERCISES) {
      expect('emg' in e).toBe(false);
    }
  });
});

describe('conversion to allocator slots', () => {
  it('produces a usable slot for every record', () => {
    expect(SEED_SLOTS.length).toBe(SEED_EXERCISES.length);
    for (const s of SEED_SLOTS) {
      expect(s.minutesPerSet).toBeGreaterThan(0.5);
      expect(s.minutesPerSet).toBeLessThan(10);
      expect(Object.keys(s.contributions).length).toBeGreaterThan(0);
    }
  });

  it('derives minutes per set from work plus rest', () => {
    const bench = SEED_EXERCISES.find((e) => e.id === 'bb-bench')!;
    const slot = toExerciseSlot(bench);
    expect(slot.minutesPerSet).toBeCloseTo((40 + 180) / 60, 6);
  });

  it('drives the allocator end to end', () => {
    const plan = planWeek({
      slots: SEED_SLOTS,
      sessions: [
        { label: 'A', minutes: 60 },
        { label: 'B', minutes: 60 },
        { label: 'C', minutes: 60 },
      ],
      goals: defaultGoals(),
    });
    expect(plan.totalSets).toBeGreaterThan(20);
    expect(plan.expectedGain).toBeGreaterThan(10);
    expect(plan.ledger.all().length).toBeGreaterThan(0);
    for (const s of plan.sessions) expect(s.minutesUsed).toBeLessThanOrEqual(60 + 1e-6);
  });
});

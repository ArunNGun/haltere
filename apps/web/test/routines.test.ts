/**
 * Tests for apps/web/src/lib/routines.ts
 *
 * Uses happy-dom which provides a localStorage implementation.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  generateId,
  findDay,
  findRoutineByDayId,
  DEFAULT_ROUTINES,
  loadRoutines,
  saveRoutines,
  loadActiveRoutineId,
  saveActiveRoutineId,
  getNextDayIndex,
  advanceDayIndex,
  loadUserProfile,
  saveUserProfile,
  type Routine,
} from '../src/lib/routines';

beforeEach(() => {
  localStorage.clear();
});

// ── generateId ────────────────────────────────────────────────────────────

describe('generateId', () => {
  it('includes the prefix', () => {
    expect(generateId('test')).toMatch(/^test-/);
  });

  it('produces unique IDs', () => {
    const ids = Array.from({ length: 100 }, () => generateId('x'));
    const set = new Set(ids);
    expect(set.size).toBe(100);
  });
});

// ── findDay / findRoutineByDayId ──────────────────────────────────────────

describe('findDay', () => {
  it('finds an existing day', () => {
    const day = findDay(DEFAULT_ROUTINES, 'aes-mon');
    expect(day).not.toBeNull();
    expect(day?.name).toBe('Chest + Shoulders A');
  });

  it('returns null for unknown dayId', () => {
    expect(findDay(DEFAULT_ROUTINES, 'no-such-day')).toBeNull();
  });
});

describe('findRoutineByDayId', () => {
  it('finds the containing routine', () => {
    const routine = findRoutineByDayId(DEFAULT_ROUTINES, 'aes-mon');
    expect(routine?.id).toBe('aesthetic-6day');
  });

  it('returns null for unknown dayId', () => {
    expect(findRoutineByDayId(DEFAULT_ROUTINES, 'ghost')).toBeNull();
  });
});

// ── DEFAULT_ROUTINES structure ────────────────────────────────────────────

describe('DEFAULT_ROUTINES', () => {
  it('has at least 1 routine', () => {
    expect(DEFAULT_ROUTINES.length).toBeGreaterThanOrEqual(1);
  });

  it('every routine has at least 1 day', () => {
    for (const r of DEFAULT_ROUTINES) {
      expect(r.days.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('every day has at least 1 exercise', () => {
    for (const r of DEFAULT_ROUTINES) {
      for (const d of r.days) {
        expect(d.exercises.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('6-Day Aesthetic has exactly 6 days', () => {
    const routine = DEFAULT_ROUTINES.find((r) => r.id === 'aesthetic-6day');
    expect(routine?.days.length).toBe(6);
  });
});

// ── loadRoutines / saveRoutines ───────────────────────────────────────────

describe('loadRoutines', () => {
  it('returns DEFAULT_ROUTINES when nothing is saved', () => {
    const loaded = loadRoutines();
    expect(loaded).toEqual(DEFAULT_ROUTINES);
  });

  it('returns saved routines', () => {
    const custom: Routine[] = [
      { id: 'c1', name: 'Custom', description: '', days: [] },
    ];
    saveRoutines(custom);
    expect(loadRoutines()).toEqual(custom);
  });

  it('falls back to defaults when stored value is empty array', () => {
    localStorage.setItem('haltere:routines', '[]');
    expect(loadRoutines()).toEqual(DEFAULT_ROUTINES);
  });
});

// ── Active routine enrollment ─────────────────────────────────────────────

describe('loadActiveRoutineId / saveActiveRoutineId', () => {
  it('returns null by default', () => {
    expect(loadActiveRoutineId()).toBeNull();
  });

  it('saves and loads a routine id', () => {
    saveActiveRoutineId('ppl');
    expect(loadActiveRoutineId()).toBe('ppl');
  });

  it('clears when saved as null', () => {
    saveActiveRoutineId('ppl');
    saveActiveRoutineId(null);
    expect(loadActiveRoutineId()).toBeNull();
  });

  it('only one routine can be active at a time', () => {
    saveActiveRoutineId('ppl');
    saveActiveRoutineId('upper-lower');
    expect(loadActiveRoutineId()).toBe('upper-lower');
  });
});

// ── Day rotation ──────────────────────────────────────────────────────────

describe('getNextDayIndex / advanceDayIndex', () => {
  it('starts at 0', () => {
    expect(getNextDayIndex('ppl', 3)).toBe(0);
  });

  it('advances through days', () => {
    advanceDayIndex('ppl', 3);
    expect(getNextDayIndex('ppl', 3)).toBe(1);
    advanceDayIndex('ppl', 3);
    expect(getNextDayIndex('ppl', 3)).toBe(2);
  });

  it('wraps back to 0 after the last day', () => {
    advanceDayIndex('ppl', 3); // → 1
    advanceDayIndex('ppl', 3); // → 2
    advanceDayIndex('ppl', 3); // → 0
    expect(getNextDayIndex('ppl', 3)).toBe(0);
  });

  it('different routines have independent counters', () => {
    advanceDayIndex('ppl', 3);
    advanceDayIndex('ppl', 3);
    expect(getNextDayIndex('ppl', 3)).toBe(2);
    expect(getNextDayIndex('upper-lower', 4)).toBe(0);
  });

  it('handles totalDays = 1 without wrapping errors', () => {
    advanceDayIndex('single', 1);
    expect(getNextDayIndex('single', 1)).toBe(0);
  });
});

// ── User profile ──────────────────────────────────────────────────────────

describe('loadUserProfile / saveUserProfile', () => {
  it('returns defaults when nothing is stored', () => {
    const p = loadUserProfile();
    expect(p.units).toBe('kg');
    expect(p.bodyWeightKg).toBeNull();
  });

  it('saves and loads correctly', () => {
    saveUserProfile({ units: 'lb', bodyWeightKg: 80, gender: 'male', heightCm: 178 });
    const p = loadUserProfile();
    expect(p.units).toBe('lb');
    expect(p.bodyWeightKg).toBe(80);
  });
});

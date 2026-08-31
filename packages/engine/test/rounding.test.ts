import { describe, expect, it } from 'vitest';
import {
  IMPERIAL_GYM,
  METRIC_GYM,
  loadableLoads,
  nextStepUp,
  progressionLadder,
  roundToLoadable,
} from '../src/rounding.js';

describe('loadable lattices', () => {
  it('starts a metric barbell at the empty bar and steps by 2.5 kg', () => {
    const lattice = loadableLoads(METRIC_GYM, 'barbell', 200);
    expect(lattice[0]).toBe(20);
    expect(lattice).toContain(22.5);
    expect(lattice).toContain(100);
    expect(lattice).not.toContain(21);
  });

  it('gives a 5 lb minimum step on an imperial bar', () => {
    const lattice = loadableLoads(IMPERIAL_GYM, 'barbell', 400);
    expect(lattice[0]).toBe(45);
    expect(lattice).toContain(50);
    expect(lattice).not.toContain(47.5);
  });

  it('adds half-kilo steps when micro-plates exist', () => {
    const lattice = loadableLoads({ ...METRIC_GYM, hasMicroplates: true }, 'barbell', 120);
    expect(lattice).toContain(20.5);
    expect(lattice).toContain(21);
  });

  it('snaps dumbbells to the enumerated ladder, not a modulus', () => {
    const lattice = loadableLoads(METRIC_GYM, 'dumbbell');
    expect(lattice).toContain(22.5);
    expect(lattice).not.toContain(21);
    // Non-uniform: 2 kg steps low down, 5 kg steps at the top.
    expect(lattice).toContain(45);
    expect(lattice).not.toContain(42.5);
  });

  it('returns nothing loadable for bodyweight', () => {
    expect(loadableLoads(METRIC_GYM, 'bodyweight')).toEqual([]);
  });
});

describe('rounding', () => {
  it('rounds to the nearest achievable load', () => {
    const lattice = loadableLoads(METRIC_GYM, 'barbell', 200);
    expect(roundToLoadable(101, lattice)).toBe(100);
    expect(roundToLoadable(104, lattice)).toBe(105);
  });

  it('rounds down when asked, for a top single', () => {
    const lattice = loadableLoads(METRIC_GYM, 'barbell', 200);
    expect(roundToLoadable(104, lattice, 'down')).toBe(102.5);
  });

  it('clamps at the ends of the lattice', () => {
    const lattice = loadableLoads(METRIC_GYM, 'barbell', 100);
    expect(roundToLoadable(5, lattice)).toBe(20);
    expect(roundToLoadable(9999, lattice)).toBe(lattice[lattice.length - 1]);
  });

  it('finds the next step up', () => {
    const lattice = loadableLoads(METRIC_GYM, 'barbell', 200);
    expect(nextStepUp(100, lattice)).toBe(102.5);
    expect(nextStepUp(1e9, lattice)).toBeNull();
  });
});

describe('the fallback ladder', () => {
  const barbell = loadableLoads(METRIC_GYM, 'barbell', 300);
  const dumbbell = loadableLoads(METRIC_GYM, 'dumbbell');

  it('takes a fine step when one exists', () => {
    const step = progressionLadder({
      currentLoad: 150,
      currentReps: 8,
      targetRir: 2,
      repRange: [6, 10],
      lattice: barbell,
      hasMicroplates: false,
    });
    expect(step.rung).toBe('round');
    expect(step.load).toBe(152.5);
  });

  it('adds a rep instead of a coarse jump on small loads', () => {
    // 10 kg -> 12 kg dumbbell is a 20% jump. Never do that.
    const step = progressionLadder({
      currentLoad: 10,
      currentReps: 10,
      targetRir: 2,
      repRange: [8, 14],
      lattice: dumbbell,
      hasMicroplates: false,
    });
    expect(step.rung).toBe('add-rep');
    expect(step.load).toBe(10);
    expect(step.reps).toBe(11);
    expect(step.reason).toMatch(/jump|rep/i);
  });

  it('reduces target RIR once the rep range is exhausted', () => {
    const step = progressionLadder({
      currentLoad: 10,
      currentReps: 14,
      targetRir: 2,
      repRange: [8, 14],
      lattice: dumbbell,
      hasMicroplates: false,
    });
    expect(step.rung).toBe('reduce-rir');
    expect(step.targetRir).toBe(1);
  });

  it('adds a set when effort and reps are both maxed and time allows', () => {
    const step = progressionLadder({
      currentLoad: 10,
      currentReps: 14,
      targetRir: 0,
      repRange: [8, 14],
      lattice: dumbbell,
      hasMicroplates: false,
      timeBudgetAllowsAnotherSet: true,
    });
    expect(step.rung).toBe('add-set');
  });

  it('suggests micro-plates with the actual arithmetic', () => {
    const step = progressionLadder({
      currentLoad: 10,
      currentReps: 14,
      targetRir: 0,
      repRange: [8, 14],
      lattice: dumbbell,
      hasMicroplates: false,
      timeBudgetAllowsAnotherSet: false,
    });
    expect(step.rung).toBe('suggest-microplates');
    expect(step.reason).toMatch(/%/);
  });

  it('never emits a load that is not on the lattice', () => {
    for (const load of [20, 40, 62.5, 100, 142.5]) {
      const step = progressionLadder({
        currentLoad: load,
        currentReps: 8,
        targetRir: 2,
        repRange: [6, 10],
        lattice: barbell,
        hasMicroplates: false,
      });
      if (step.rung === 'round') expect(barbell).toContain(step.load);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  isValidStrengthObservation,
  loadForReps,
  newPersonalCurve,
  percentForTarget,
  populationReps,
  populationRepsSd,
  repsAtLoad,
  repsAtPercent,
  updateOffset,
} from '../src/repCurve.js';

describe('the Nuzzo population curve', () => {
  it('reproduces the published means', () => {
    expect(populationReps(80)).toBeCloseTo(9.75, 2);
    expect(populationReps(70)).toBeCloseTo(14.8, 2);
    expect(populationReps(90)).toBeCloseTo(4.94, 2);
    expect(populationReps(80, 'benchPress')).toBeCloseTo(8.82, 2);
    expect(populationReps(80, 'legPress')).toBeCloseTo(13.05, 2);
  });

  it('reproduces the between-individual SDs, which are the point', () => {
    expect(populationRepsSd(80)).toBeCloseTo(2.51, 2);
    expect(populationRepsSd(60)).toBeCloseTo(4.37, 2);
  });

  it('confirms leg press permits more reps than bench at every load', () => {
    for (const pct of [50, 60, 70, 80, 90, 95]) {
      expect(populationReps(pct, 'legPress')).toBeGreaterThan(populationReps(pct, 'benchPress'));
    }
  });

  it('is monotone decreasing in load', () => {
    for (let pct = 35; pct < 95; pct += 1) {
      expect(populationReps(pct + 1)).toBeLessThan(populationReps(pct));
    }
  });

  it('interpolates smoothly between table points', () => {
    const mid = populationReps(77.5);
    expect(mid).toBeGreaterThan(populationReps(80));
    expect(mid).toBeLessThan(populationReps(75));
  });
});

describe('personal curve', () => {
  it('reproduces the population curve at zero offset', () => {
    const c = newPersonalCurve(100);
    expect(repsAtLoad(c, 80)).toBeCloseTo(populationReps(80), 6);
  });

  it('captures a genuinely high-rep individual', () => {
    const c = { ...newPersonalCurve(100), offset: Math.log(1.5) };
    expect(repsAtPercent(c, 80)).toBeCloseTo(9.75 * 1.5, 2);
  });

  it('round-trips load and reps', () => {
    const c = newPersonalCurve(140);
    for (const reps of [3, 5, 8, 10, 12]) {
      const load = loadForReps(c, reps);
      expect(repsAtLoad(c, load)).toBeCloseTo(reps, 1);
    }
  });

  it('gives a lower load for more reps', () => {
    const c = newPersonalCurve(100);
    expect(loadForReps(c, 12)).toBeLessThan(loadForReps(c, 5));
  });

  it('accounts for reps in reserve when picking a percentage', () => {
    const c = newPersonalCurve(100);
    const hard = percentForTarget(c, 8, 0);
    const easy = percentForTarget(c, 8, 3);
    expect(easy).toBeLessThan(hard);
  });
});

describe('offset learning', () => {
  it('moves toward an individual who out-performs the population', () => {
    let c = newPersonalCurve(100);
    const load = 80;
    for (let i = 0; i < 8; i += 1) c = updateOffset(c, load, 15);
    expect(c.offset).toBeGreaterThan(0);
    expect(repsAtLoad(c, load)).toBeGreaterThan(populationReps(80));
  });

  it('is bounded so one wild set cannot relocate the curve', () => {
    let c = newPersonalCurve(100);
    for (let i = 0; i < 50; i += 1) c = updateOffset(c, 80, 60);
    expect(Math.abs(c.offset)).toBeLessThanOrEqual(3 * 0.26 + 1e-9);
  });

  it('ignores nonsense input', () => {
    const c = newPersonalCurve(100);
    expect(updateOffset(c, 80, 0)).toEqual(c);
    expect(updateOffset({ ...c, oneRepMax: 0 }, 80, 10).offset).toBe(0);
  });
});

describe('strength observation validity window', () => {
  it('accepts sets in the 70-90% band at 12 reps or fewer', () => {
    const c = newPersonalCurve(100);
    expect(isValidStrengthObservation(c, 80, 8)).toBe(true);
    expect(isValidStrengthObservation(c, 90, 4)).toBe(true);
  });

  it('rejects light sets, where RIR error explodes', () => {
    const c = newPersonalCurve(100);
    expect(isValidStrengthObservation(c, 60, 20)).toBe(false);
    expect(isValidStrengthObservation(c, 50, 25)).toBe(false);
  });

  it('rejects very high rep sets even at a valid load', () => {
    const c = newPersonalCurve(100);
    expect(isValidStrengthObservation(c, 75, 18)).toBe(false);
  });
});

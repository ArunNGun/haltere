import { describe, expect, it } from 'vitest';
import {
  RIR_BIAS_PRIOR_MEAN,
  RIR_BIAS_PRIOR_SD,
  RirCalibrator,
  beliefSd,
  priorBelief,
  updateBelief,
} from '../src/calibration.js';

import { gauss, makeRng } from './rng.js';

describe('RIR bias calibration', () => {
  it('starts at the population prior', () => {
    const b = priorBelief();
    expect(b.mu).toBe(RIR_BIAS_PRIOR_MEAN);
    expect(beliefSd(b)).toBeCloseTo(RIR_BIAS_PRIOR_SD, 6);
    expect(b.n).toBe(0);
  });

  it('converges on a user who genuinely leaves 2.5 reps', () => {
    const truth = -2.5;

    // The prior is off by 1.5 reps before any evidence.
    expect(Math.abs(priorBelief().mu - truth)).toBeCloseTo(1.5, 1);

    // Averaged over many users rather than one lucky seed: this tests the estimator, not the RNG.
    const meanAbsErrorAfter = (n: number) => {
      let total = 0;
      const runs = 400;
      for (let r = 0; r < runs; r += 1) {
        const rng = makeRng(1000 + r * 7919);
        let b = priorBelief();
        for (let i = 0; i < n; i += 1) b = updateBelief(b, gauss(rng, truth, 1.2));
        total += Math.abs(b.mu - truth);
      }
      return total / runs;
    };

    const e0 = Math.abs(priorBelief().mu - truth);
    const e4 = meanAbsErrorAfter(4);
    const e12 = meanAbsErrorAfter(12);

    // Most of the movement happens immediately, and it keeps improving.
    expect(e4).toBeLessThan(e0);
    expect(e12).toBeLessThan(e4);
    // Within half a rep on average after four calibrated observations.
    expect(e4).toBeLessThan(0.5);
    expect(e12).toBeLessThan(0.35);
  });

  it('tightens the interval enough to prescribe from', () => {
    const rng = makeRng(7);
    let b = priorBelief();
    for (let i = 0; i < 12; i += 1) b = updateBelief(b, gauss(rng, -2.5, 1.2));
    expect(beliefSd(b)).toBeLessThan(0.45);
  });

  it('shrinks uncertainty monotonically', () => {
    let b = priorBelief();
    let previous = beliefSd(b);
    for (let i = 0; i < 20; i += 1) {
      b = updateBelief(b, -2);
      const sd = beliefSd(b);
      expect(sd).toBeLessThan(previous);
      previous = sd;
    }
  });
});

describe('hierarchical calibrator', () => {
  it('behaves like a population-average app with no data', () => {
    const c = new RirCalibrator();
    // Called 2 RIR, corrected upward because most people underestimate by ~1.
    expect(c.correct(2, 'bench')).toBeCloseTo(3.0, 6);
    expect(c.observations()).toBe(0);
  });

  it('diverges from the prior only as evidence accumulates', () => {
    const c = new RirCalibrator();
    const before = c.correct(2, 'bench');
    for (let i = 0; i < 6; i += 1) c.observe('bench', 2, 5, { loadPct: 80 });
    const after = c.correct(2, 'bench', { loadPct: 80 });
    // This user consistently had 3 more reps than they claimed.
    expect(after).toBeGreaterThan(before);
    expect(c.observations('bench')).toBe(6);
  });

  it('keeps per-exercise estimates separate', () => {
    const c = new RirCalibrator();
    for (let i = 0; i < 6; i += 1) c.observe('squat', 2, 6, { loadPct: 80 });
    const squat = c.bias('squat', { loadPct: 80 }).mu;
    const curl = c.bias('curl', { loadPct: 80 }).mu;
    expect(squat).not.toBeCloseTo(curl, 3);
  });

  it('never returns a negative corrected RIR', () => {
    const c = new RirCalibrator();
    for (let i = 0; i < 10; i += 1) c.observe('bench', 0, 0);
    expect(c.correct(0, 'bench')).toBeGreaterThanOrEqual(0);
  });

  it('round-trips through JSON', () => {
    const c = new RirCalibrator();
    for (let i = 0; i < 5; i += 1) c.observe('bench', 3, 5, { loadPct: 80 });
    const restored = RirCalibrator.fromJSON(JSON.parse(JSON.stringify(c.toJSON())));
    expect(restored.correct(3, 'bench', { loadPct: 80 })).toBeCloseTo(
      c.correct(3, 'bench', { loadPct: 80 }),
      9,
    );
  });
});

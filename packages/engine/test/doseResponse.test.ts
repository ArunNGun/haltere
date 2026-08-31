import { describe, expect, it } from 'vitest';
import {
  PELLAND_FITTED,
  SDES,
  efficiencyTier,
  gainDelta,
  hypertrophyGain,
  hypertrophyMarginal,
  isDetectable,
  strengthCaptureFraction,
  strengthGain,
} from '../src/doseResponse.js';

describe('dose-response refit', () => {
  it('reproduces every published hypertrophy mean to within 0.11 pp', () => {
    let worst = 0;
    for (const point of PELLAND_FITTED.hypertrophy) {
      const err = Math.abs(hypertrophyGain(point.sets) - point.mean);
      worst = Math.max(worst, err);
    }
    expect(worst).toBeLessThanOrEqual(0.11);
  });

  it('reproduces every published strength mean to within 0.05 pp', () => {
    let worst = 0;
    for (const point of PELLAND_FITTED.strength) {
      const err = Math.abs(strengthGain(point.sets) - point.mean);
      worst = Math.max(worst, err);
    }
    expect(worst).toBeLessThanOrEqual(0.05);
  });

  it('stays inside the published credible intervals wherever they are given', () => {
    for (const point of PELLAND_FITTED.hypertrophy) {
      if (!point.ci) continue;
      const v = hypertrophyGain(point.sets);
      expect(v).toBeGreaterThanOrEqual(point.ci[0]);
      expect(v).toBeLessThanOrEqual(point.ci[1]);
    }
  });

  it('is monotone increasing and concave in hypertrophy', () => {
    for (let s = 0; s < 40; s += 0.5) {
      expect(hypertrophyGain(s + 0.5)).toBeGreaterThan(hypertrophyGain(s));
      expect(hypertrophyMarginal(s + 0.5)).toBeLessThan(hypertrophyMarginal(s));
    }
  });

  it('never plateaus for hypertrophy across the observed range', () => {
    // Pelland's headline structural finding: diminishing returns that accelerate, no turn-over.
    expect(hypertrophyMarginal(40)).toBeGreaterThan(0);
    expect(hypertrophyGain(40)).toBeGreaterThan(hypertrophyGain(30));
  });
});

describe('marginal value - the Allocator currency', () => {
  it('matches the values the design document publishes', () => {
    const expected: Record<number, number> = {
      4: 0.41,
      8: 0.306,
      12: 0.255,
      20: 0.2,
      30: 0.165,
    };
    for (const [sets, want] of Object.entries(expected)) {
      expect(hypertrophyMarginal(Number(sets))).toBeCloseTo(want, 2);
    }
  });

  it('reproduces the junk-volume arithmetic', () => {
    // 24th side-delt set at 1.75 min vs 7th hamstring set at 2.00 min.
    const sideDelt = hypertrophyMarginal(23) / 1.75;
    const hamstring = hypertrophyMarginal(6) / 2.0;
    expect(sideDelt).toBeCloseTo(0.1071, 4);
    expect(hamstring).toBeCloseTo(0.1735, 4);
    expect(hamstring / sideDelt).toBeCloseTo(1.62, 2);
  });
});

describe('smallest detectable effect', () => {
  it('confirms most realistic volume changes sit inside the noise floor', () => {
    // The uncomfortable result that shapes the whole product.
    expect(isDetectable(gainDelta(5, 10), 'hypertrophy')).toBe(false);
    expect(isDetectable(gainDelta(10, 15), 'hypertrophy')).toBe(false);
    expect(isDetectable(gainDelta(15, 25), 'hypertrophy')).toBe(false);
    expect(isDetectable(gainDelta(20, 30), 'hypertrophy')).toBe(false);
    // Only a doubling clears it.
    expect(isDetectable(gainDelta(10, 20), 'hypertrophy')).toBe(true);
  });

  it('confirms only the 1 to 3 step clears the strength threshold', () => {
    expect(isDetectable(gainDelta(1, 3, 'strength'), 'strength')).toBe(true);
    expect(isDetectable(gainDelta(2, 5, 'strength'), 'strength')).toBe(false);
    expect(isDetectable(gainDelta(5, 10, 'strength'), 'strength')).toBe(false);
  });

  it('uses the published SDES values', () => {
    expect(SDES.hypertrophy).toBe(2.05);
    expect(SDES.strength).toBe(3.96);
  });
});

describe('strength saturation', () => {
  it('shows the strength floor is cheap', () => {
    expect(strengthCaptureFraction(1)).toBeCloseTo(0.497, 2);
    expect(strengthCaptureFraction(3)).toBeCloseTo(0.766, 2);
    expect(strengthCaptureFraction(4)).toBeCloseTo(0.819, 2);
    expect(strengthCaptureFraction(6)).toBeCloseTo(0.881, 2);
  });

  it('saturates far faster than hypertrophy', () => {
    const strengthRatio = strengthGain(5) / strengthGain(30);
    const hypRatio = hypertrophyGain(5) / hypertrophyGain(30);
    expect(strengthRatio).toBeGreaterThan(hypRatio + 0.5);
  });
});

describe('efficiency tiers', () => {
  it('labels doses the way Pelland does', () => {
    expect(efficiencyTier(3)).toBe('below-minimum');
    expect(efficiencyTier(4)).toBe('minimum-effective');
    expect(efficiencyTier(8)).toBe('higher-efficiency');
    expect(efficiencyTier(15)).toBe('intermediate');
    expect(efficiencyTier(25)).toBe('lower-efficiency');
    expect(efficiencyTier(50)).toBe('insufficient-data');
  });
});

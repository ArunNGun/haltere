import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SESSION_SD,
  isRealImprovement,
  newFilter,
  observationSd,
  read,
  sessionSd,
  step,
} from '../src/estimator.js';

import { gauss, makeRng } from './rng.js';

describe('local linear trend filter', () => {
  it('tracks a genuine trend far more closely than the raw observations', () => {
    const rng = makeRng(11);
    let f = newFilter(100);
    let worstFiltered = 0;
    let worstRaw = 0;

    for (let i = 1; i <= 16; i += 1) {
      const truth = 100 + 0.45 * i;
      const raw = gauss(rng, truth, 2.6);
      f = step(f, raw, 2.6);
      worstRaw = Math.max(worstRaw, Math.abs(raw - truth));
      if (i >= 6) worstFiltered = Math.max(worstFiltered, Math.abs(read(f).level - truth));
    }

    expect(worstFiltered).toBeLessThan(worstRaw);
    expect(worstFiltered).toBeLessThan(3.0);
  });

  it('recovers a positive slope on a genuinely improving lifter', () => {
    const rng = makeRng(3);
    let f = newFilter(100);
    for (let i = 1; i <= 20; i += 1) f = step(f, gauss(rng, 100 + 0.45 * i, 2.6), 2.6);
    expect(read(f).slope).toBeGreaterThan(0.15);
  });

  it('produces an interval that tightens with evidence', () => {
    const rng = makeRng(5);
    let f = newFilter(100);
    const first = read(step(f, gauss(rng, 100, 2.6), 2.6));
    for (let i = 0; i < 20; i += 1) f = step(f, gauss(rng, 100, 2.6), 2.6);
    const later = read(f);
    expect(later.sd).toBeLessThan(first.sd);
    expect(later.hi95 - later.lo95).toBeLessThan(first.hi95 - first.lo95);
  });

  it('dips far less often than the raw per-set estimate would', () => {
    // The claim is comparative, not absolute: the raw number a competitor displays zig-zags on
    // roughly half of all sessions, which is what produces "it went down when I got stronger".
    let filteredDips = 0;
    let rawDips = 0;
    const runs = 200;

    for (let r = 0; r < runs; r += 1) {
      const rng = makeRng(500 + r * 7919);
      let f = newFilter(100);
      let prevLevel = -Infinity;
      let prevRaw = -Infinity;
      for (let i = 1; i <= 24; i += 1) {
        const raw = gauss(rng, 100 + 0.6 * i, 2.6);
        f = step(f, raw, 2.6);
        const level = read(f).level;
        if (level < prevLevel) filteredDips += 1;
        if (raw < prevRaw) rawDips += 1;
        prevLevel = level;
        prevRaw = raw;
      }
    }

    expect(filteredDips).toBeLessThan(rawDips * 0.5);
  });
});

describe('stall detector operating characteristics', () => {
  /**
   * These four numbers are the difference between a deload trigger and a superstition.
   * Reported in the design document and pinned here.
   */
  function fireRate(trueSlope: number, seedBase: number, runs = 600) {
    let fired = 0;
    const sessions: number[] = [];
    for (let r = 0; r < runs; r += 1) {
      const rng = makeRng(seedBase + r * 7919);
      let f = newFilter(100);
      for (let i = 1; i <= 20; i += 1) {
        f = step(f, gauss(rng, 100 + trueSlope * i, 2.6), 2.6);
        if (read(f).slope < -0.5) {
          fired += 1;
          sessions.push(i);
          break;
        }
      }
    }
    sessions.sort((a, b) => a - b);
    return {
      rate: fired / runs,
      median: sessions.length > 0 ? sessions[Math.floor(sessions.length / 2)]! : null,
    };
  }

  it('always catches a real 1.0 kg/session decline', () => {
    const { rate, median } = fireRate(-1.0, 1000);
    expect(rate).toBeGreaterThan(0.97);
    expect(median).not.toBeNull();
    expect(median!).toBeLessThanOrEqual(10);
  });

  it('usually catches a marginal 0.5 kg/session decline', () => {
    const { rate } = fireRate(-0.5, 2000);
    expect(rate).toBeGreaterThan(0.7);
  });

  it('rarely false-alarms on a true plateau', () => {
    const { rate } = fireRate(0, 3000);
    expect(rate).toBeLessThan(0.15);
  });

  it('essentially never interrupts a working programme', () => {
    const { rate } = fireRate(0.45, 4000);
    expect(rate).toBeLessThan(0.05);
  });
});

describe('observation weighting', () => {
  it('weights a heavy low-rep set far more than a light high-rep one', () => {
    const heavy = observationSd({ repSensitivity: 100 / 30, rirSd: 0.4, sessionSd: 2.6 });
    const light = observationSd({ repSensitivity: 100 / 30, rirSd: 1.45, sessionSd: 2.6 });
    expect(heavy).toBeLessThan(light);
  });

  it('falls back to the default session noise before enough data exists', () => {
    const f = newFilter(100);
    expect(sessionSd(f)).toBe(DEFAULT_SESSION_SD);
  });

  it('learns the user own noise floor once enough sessions exist', () => {
    const rng = makeRng(31);
    let f = newFilter(100);
    // A very consistent lifter.
    for (let i = 0; i < 25; i += 1) f = step(f, gauss(rng, 100, 0.6), 0.6);
    expect(sessionSd(f)).toBeLessThan(DEFAULT_SESSION_SD);
  });
});

describe('personal records', () => {
  it('refuses to declare a PR inside the noise', () => {
    const rng = makeRng(41);
    let f = newFilter(100);
    for (let i = 0; i < 10; i += 1) f = step(f, gauss(rng, 100, 2.6), 2.6);
    const r = read(f);
    expect(isRealImprovement(r, r.level - 0.5)).toBe(false);
  });

  it('declares one when the change clears the detectable threshold', () => {
    const rng = makeRng(43);
    let f = newFilter(100);
    for (let i = 0; i < 20; i += 1) f = step(f, gauss(rng, 100, 1.0), 1.0);
    const r = read(f);
    expect(isRealImprovement(r, r.level - 20)).toBe(true);
  });
});

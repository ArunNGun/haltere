import { describe, expect, it } from 'vitest';
import { brokenHybrid1RM, estimate1RM, formulaSpread, percentOf1RM } from '../src/e1rm.js';

describe('the non-monotonic hybrid bug', () => {
  it('reproduces the documented 11.5 kg drop after getting stronger', () => {
    // A real user report: bench e1RM fell from 107 kg to 96 kg going 75x13 -> 80x7.
    const before = brokenHybrid1RM(75, 13);
    const after = brokenHybrid1RM(80, 7);
    expect(before).toBeCloseTo(107.5, 1);
    expect(after).toBeCloseTo(96.0, 1);
    expect(before - after).toBeCloseTo(11.5, 1);
    // The user unambiguously got stronger and the number went DOWN.
    expect(after).toBeLessThan(before);
  });

  it('is gameable in the other direction', () => {
    // A light 20-rep set outscores a genuinely hard triple.
    const cheap = brokenHybrid1RM(60, 20);
    const honest = brokenHybrid1RM(100, 3);
    expect(cheap).toBeGreaterThan(honest * 0.9);
  });
});

describe('classical formulas', () => {
  it('agrees with the published percentage table', () => {
    expect(percentOf1RM(10, 'epley')).toBeCloseTo(75.0, 1);
    expect(percentOf1RM(10, 'brzycki')).toBeCloseTo(75.0, 1);
    expect(percentOf1RM(10, 'wathen')).toBeCloseTo(74.2, 1);
    expect(percentOf1RM(10, 'oconner')).toBeCloseTo(80.0, 1);
    expect(percentOf1RM(5, 'epley')).toBeCloseTo(85.7, 1);
    expect(percentOf1RM(5, 'brzycki')).toBeCloseTo(88.9, 1);
  });

  it('confirms Epley and Brzycki are identical at exactly 10 reps', () => {
    expect(percentOf1RM(10, 'epley')).toBeCloseTo(percentOf1RM(10, 'brzycki'), 6);
  });

  it('shows the formulas disagree by ~6 points at 10 reps and ~9 at 12', () => {
    expect(formulaSpread(10).spread).toBeCloseTo(5.8, 0);
    expect(formulaSpread(12).spread).toBeCloseTo(8.8, 0);
  });

  it('guards the singularities', () => {
    expect(Number.isFinite(estimate1RM(100, 37, 'brzycki'))).toBe(true);
    expect(estimate1RM(100, 37, 'brzycki')).toBeGreaterThan(0);
    expect(Number.isFinite(estimate1RM(100, 40, 'lander'))).toBe(true);
    expect(estimate1RM(100, 40, 'lander')).toBeGreaterThan(0);
  });

  it('treats a single as itself rather than inflating it', () => {
    expect(estimate1RM(100, 1, 'epley')).toBe(100);
  });

  it('returns zero for nonsense input', () => {
    expect(estimate1RM(0, 5)).toBe(0);
    expect(estimate1RM(-10, 5)).toBe(0);
  });
});

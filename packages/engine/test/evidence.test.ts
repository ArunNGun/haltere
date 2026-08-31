import { describe, expect, it } from 'vitest';
import { evidenceSummary, getParam, param, paramsByTier, registry } from '../src/evidence.js';
import '../src/index.js';

describe('the evidence registry', () => {
  it('registers every engine constant', () => {
    expect(registry().length).toBeGreaterThan(30);
  });

  it('reports an honest split between knowledge and assumption', () => {
    const s = evidenceSummary();
    // The claim the whole project rests on: roughly a third of what an engine like this needs has
    // no validated value anywhere. If this ever inverts, something has been quietly overclaimed.
    expect(s.C).toBeGreaterThan(s.A);
    expect(s.A).toBeGreaterThan(5);
    expect(s.D).toBeGreaterThan(0);
  });

  it('marks editorial TUNING priors as user-editable', () => {
    /**
     * A Tier C value is either a tuning knob or a validity limit, and they are not the same thing.
     * `e1rm.repLimit` says the classical formulas stop being defensible above 10 reps; letting a
     * user raise that would not make the formulas valid, it would just hide the problem. Validity
     * limits stay locked. Everything else the user can argue with.
     */
    const validityLimits = new Set(['e1rm.repLimit']);
    const tuning = paramsByTier('C').filter(
      (p) => !validityLimits.has(p.key) && !p.key.startsWith('doseResponse.'),
    );
    expect(tuning.length).toBeGreaterThan(10);
    for (const p of tuning) {
      expect(p.editable, `${p.key} should be user-editable`).toBe(true);
    }
  });

  it('gives every parameter a real source string', () => {
    for (const p of registry()) {
      expect(p.evidence.source.length).toBeGreaterThan(8);
    }
  });

  it('labels double progression as a convention, not evidence', () => {
    const policy = getParam('prescriber.defaultPolicy');
    expect(policy?.evidence.tier).toBe('D');
    expect(policy?.evidence.source.toLowerCase()).toContain('convention');
  });

  it('tolerates a module being loaded twice by a bundler', () => {
    // Registration happens at module scope. A duplicate identical registration must be a no-op,
    // not a crash at import time.
    expect(() => param('test.idempotent', 42, { tier: 'C', source: 'test fixture value' })).not.toThrow();
    expect(() => param('test.idempotent', 42, { tier: 'C', source: 'test fixture value' })).not.toThrow();
  });

  it('still catches a genuine key collision', () => {
    param('test.conflict', 1, { tier: 'C', source: 'test fixture value' });
    expect(() => param('test.conflict', 2, { tier: 'C', source: 'test fixture value' })).toThrow(
      /Conflicting registration/,
    );
  });
});

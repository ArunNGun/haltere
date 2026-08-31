/**
 * Evidence tiers.
 *
 * Roughly a third of the parameters a training engine needs have no validated value anywhere in
 * the published literature. Competing products ship those as science. We ship them as labelled
 * priors that default to neutral and are learned from the user where possible.
 *
 * Every constant in this package is registered here so the Uncertainty screen can enumerate
 * exactly what the engine is guessing at. See CLAUDE.md §3.
 */

export type EvidenceTier =
  /** Meta-analysis or well-powered replicated RCT with a usable effect size. */
  | 'A'
  /** Single good study, or a defensible derivation from Tier A material. */
  | 'B'
  /** Editorial prior. Coherent, plausible, untested. */
  | 'C'
  /** Engineering convention with no empirical support. */
  | 'D';

export interface Evidence {
  readonly tier: EvidenceTier;
  /** Citation, or a plain statement that none exists. */
  readonly source: string;
  /** What a reader should know before trusting this number. */
  readonly note?: string;
}

export interface Param<T> {
  readonly key: string;
  readonly value: T;
  readonly evidence: Evidence;
  readonly unit?: string;
  /** Whether the user may override this in settings. Tier C and D should almost always be true. */
  readonly editable: boolean;
}

const REGISTRY = new Map<string, Param<unknown>>();

/**
 * Register a parameter and return its value.
 *
 * Usage keeps the constant readable at the point of use while still recording provenance:
 *
 *   export const BETA_HYPERTROPHY = param('doseResponse.betaHypertrophy', 1.836, {
 *     tier: 'A', source: 'Pelland et al. 2026, Sports Med 56(2)',
 *   }, { unit: 'pp', editable: false });
 */
export function param<T>(
  key: string,
  value: T,
  evidence: Evidence,
  opts: { unit?: string; editable?: boolean } = {},
): T {
  // Registration happens at module scope, so this runs again whenever a bundler resolves the same
  // module twice (mixed deep and barrel imports, dual ESM/CJS, HMR). Re-registering an identical
  // value is benign and must not crash the library at import time. A DIFFERENT value under the
  // same key is a genuine programming error and still throws.
  const existing = REGISTRY.get(key);
  if (existing) {
    if (!Object.is(existing.value, value)) {
      throw new Error(
        `Conflicting registration for parameter "${key}": ${String(existing.value)} then ${String(value)}`,
      );
    }
    return value;
  }

  const entry: Param<T> = {
    key,
    value,
    evidence,
    editable: opts.editable ?? (evidence.tier === 'C' || evidence.tier === 'D'),
    ...(opts.unit !== undefined ? { unit: opts.unit } : {}),
  };
  REGISTRY.set(key, entry as Param<unknown>);
  return value;
}

/** Every registered parameter, for the Uncertainty screen. */
export function registry(): readonly Param<unknown>[] {
  return [...REGISTRY.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function paramsByTier(tier: EvidenceTier): readonly Param<unknown>[] {
  return registry().filter((p) => p.evidence.tier === tier);
}

export function getParam(key: string): Param<unknown> | undefined {
  return REGISTRY.get(key);
}

/**
 * A count of what the engine knows versus what it is assuming. The honest headline for the
 * Uncertainty screen.
 */
export function evidenceSummary(): Record<EvidenceTier, number> {
  const out: Record<EvidenceTier, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const p of REGISTRY.values()) out[p.evidence.tier] += 1;
  return out;
}

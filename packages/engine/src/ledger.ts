/**
 * The Ledger. Explainability as a subsystem, not as logging.
 *
 * Every engine decision writes a structured record. Three rules:
 *
 *   1. Nothing changes silently. If the engine moved something, there is a record.
 *   2. Every record is reversible, and reversing one teaches the engine.
 *   3. Every record carries an evidence tier.
 *
 * A competitor's most-cited failure is the absence of exactly this: their end-of-week inventory
 * "phrases volume manipulations as 'ramping up my training', which tells the user nothing about
 * HOW that will occur".
 */

import type { EvidenceTier } from './evidence.js';
import type { ExerciseId, MuscleId } from './types.js';

export type DecisionScope = 'week' | 'session' | 'set';

export type DecisionKind =
  | 'added_set'
  | 'removed_set'
  | 'raised_load'
  | 'lowered_load'
  | 'held'
  | 'added_rep'
  | 'swapped_exercise'
  | 'shortened_session'
  | 'triggered_deload'
  | 'entered_maintenance'
  | 'return_from_layoff'
  | 'constraint_relaxed';

export type Confidence = 'high' | 'moderate' | 'low';

export interface LedgerEntry {
  readonly id: string;
  readonly at: number;
  readonly scope: DecisionScope;
  readonly decision: DecisionKind;
  readonly subject: {
    readonly exerciseId?: ExerciseId;
    readonly muscle?: MuscleId;
    readonly sessionLabel?: string;
  };
  /** The numbers the rule actually used. Rendered behind "show the numbers". */
  readonly inputs: Readonly<Record<string, number | string>>;
  /** Dotted rule identifier, e.g. 'allocator.marginalValuePerMinute'. */
  readonly rule: string;
  /** What else was considered, and why it lost. */
  readonly alternative?: {
    readonly exerciseId?: ExerciseId;
    readonly valuePerMin?: number;
  };
  readonly whyNot?: string;
  /** One plain sentence. This is what the user actually reads. */
  readonly summary: string;
  readonly evidence: { readonly tier: EvidenceTier; readonly source: string };
  readonly confidence: Confidence;
  readonly reversible: boolean;
  /** Engine version, so a v0.3 decision is still interpretable after v0.9. */
  readonly engineVersion: string;
  readonly reversedAt?: number;
}

export const ENGINE_VERSION = '0.1.0';

let counter = 0;

/** Monotonic id that does not require crypto, so the engine stays dependency-free. */
function nextId(at: number): string {
  counter = (counter + 1) % 0xffff;
  return `${at.toString(36)}-${counter.toString(36)}`;
}

export function entry(
  input: Omit<LedgerEntry, 'id' | 'at' | 'engineVersion'> & { at?: number },
): LedgerEntry {
  const at = input.at ?? Date.now();
  return { ...input, id: nextId(at), at, engineVersion: ENGINE_VERSION };
}

/**
 * A collector the Allocator and Prescriber write into. Kept explicit rather than global so the
 * engine stays pure and testable.
 */
export class Ledger {
  private readonly entries: LedgerEntry[] = [];

  add(e: LedgerEntry): void {
    this.entries.push(e);
  }

  record(input: Omit<LedgerEntry, 'id' | 'at' | 'engineVersion'> & { at?: number }): LedgerEntry {
    const e = entry(input);
    this.entries.push(e);
    return e;
  }

  all(): readonly LedgerEntry[] {
    return this.entries;
  }

  forScope(scope: DecisionScope): readonly LedgerEntry[] {
    return this.entries.filter((e) => e.scope === scope);
  }

  /** The weekly digest. Anti-black-box by policy. */
  digest(): string[] {
    return this.entries.filter((e) => e.decision !== 'held').map((e) => e.summary);
  }

  clear(): void {
    this.entries.length = 0;
  }
}

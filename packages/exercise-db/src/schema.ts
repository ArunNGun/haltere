/**
 * The exercise schema.
 *
 * This is not a lookup table; it is the engine's model of the world, and it is the layer where
 * the real differentiation sits. There is NO open exercise-to-muscle knowledge graph in existence
 * - a 2023 systematic review in IJBNPA states it outright: "This review did not identify a single
 * comprehensive ontology of PA that allowed reuse." Wikidata's "target muscle" property has three
 * subjects in all of Wikidata.
 *
 * Two design rules that are expensive to retrofit:
 *
 *   1. LICENCE FIELDS ARE FIRST-CLASS. Mixing Unlicense text, CC-BY-SA media and public-domain
 *      standards is legally fine only if you can render correct per-asset attribution. CC-BY-SA
 *      section 3(a)(2) lets a single credits screen satisfy attribution, so this is cheap - but
 *      only if the data model supports it from the start.
 *
 *   2. EVERY DERIVED FIELD CARRIES AN EVIDENCE GRADE. See the honesty ledger below.
 */

import type { EquipmentKind, MovementPattern } from '@haltere/engine';

export type EvidenceGrade =
  | 'meta_analysis'
  | 'direct_rct'
  | 'biomechanical'
  | 'textbook_taxonomy'
  | 'editorial'
  | 'unknown';

export interface Provenance {
  /** SPDX identifier, e.g. 'CC-BY-SA-4.0', 'Unlicense', 'CC0-1.0'. */
  readonly licenseSpdx: string;
  /** Required for CC-BY-SA 3(a)(1)(A). If absent, the asset CANNOT be shipped. */
  readonly licenseAuthor?: string;
  readonly licenseObjectUrl?: string;
  readonly sourceProject?: string;
  /** Post-Thaler, a CC grant on AI-generated art may be legally vacuous. Track it. */
  readonly isAiGenerated?: boolean;
}

export type MuscleRole =
  | 'primary_mover'
  | 'secondary_mover'
  | 'dynamic_stabilizer'
  | 'stabilizer';

export interface MuscleInvolvement {
  /** UBERON where one exists. */
  readonly uberonId?: string;
  /** FMA fallback for the ~74 muscle heads UBERON lacks. */
  readonly fmaId?: string;
  readonly muscleId: string;
  readonly role: MuscleRole;
  /**
   * Fractional set contribution. Feeds the Allocator directly.
   *
   * The 1.0 / 0.5 population convention is Tier A (it beat both alternatives on all four of
   * Pelland's Bayes-factor comparisons). A FLAT 0.5 applied to every exercise is not: it is the
   * single most-disliked number in a competitor's product. Per-exercise, user-editable, shown.
   */
  readonly volumeContribution: number;
  /** Does this muscle cross two joints in this movement? Governs the second-joint rule. */
  readonly biarticular?: boolean;
  readonly lengthBias?: 'long' | 'neutral' | 'short';
  readonly evidence: EvidenceGrade;
  readonly citations?: readonly string[];
}

export interface ExerciseRecord {
  readonly id: string;
  readonly slug: string;
  readonly names: Readonly<Record<string, string>>;
  readonly provenance: Provenance;

  readonly muscles: readonly MuscleInvolvement[];
  readonly pattern: MovementPattern;
  readonly equipment: EquipmentKind;

  readonly classification: {
    readonly jointCount: 'single' | 'multi';
    readonly kineticChain: 'open' | 'closed';
    readonly unilateral: boolean;
  };

  readonly loading: {
    /** Included bar or implement mass, where the logged number excludes it. */
    readonly barMassKg?: number;
    /** For dumbbell work: is the logged number per dumbbell or the total? */
    readonly perLimb?: boolean;
    readonly bodyweightFraction?: number;
  };

  readonly cost: {
    readonly workSecondsPerSet: number;
    readonly restSecondsDefault: number;
    /** Defaults to 1.0 for EVERY exercise. There is no validated per-exercise fatigue cost. */
    readonly systemicCost: number;
    readonly evidence: EvidenceGrade;
  };

  readonly skill: {
    readonly technicalDemand: 1 | 2 | 3 | 4 | 5;
    /** No published measure of any kind exists. Pure editorial. */
    readonly evidence: 'editorial';
  };

  readonly media?: {
    readonly posterUrl?: string;
    readonly animationUrl?: string;
    readonly provenance?: Provenance;
  };

  /**
   * Substitution graph.
   *
   * Does not exist in the literature. Derived from our own fields: muscle-role cosine similarity
   * plus joint-action Jaccard plus equipment distance. If we ship it, we would be first.
   */
  readonly substitutions?: readonly { readonly targetId: string; readonly similarity: number }[];

  /**
   * DELIBERATELY OMITTED: an `emg` field.
   *
   * Valid between-exercise EMG comparison requires kinematics held constant, which invalidates
   * virtually every published ranking (Vigotsky 2018). And it is refuted empirically for its
   * flagship case: Plotkin & Contreras 2023 measured EMG at session one and MRI at nine weeks -
   * hip thrust and squat produced EQUAL gluteal hypertrophy.
   */
}

/** Does this record carry enough licence information to be legally shippable? */
export function isShippable(record: ExerciseRecord): boolean {
  const needsAuthor = ['CC-BY-SA-4.0', 'CC-BY-SA-3.0', 'CC-BY-4.0', 'CC-BY-3.0'];
  const p = record.media?.provenance;
  if (!p) return true;
  if (needsAuthor.includes(p.licenseSpdx) && !p.licenseAuthor) return false;
  return true;
}

/** Convert a record into the shape the Allocator consumes. */
export function toExerciseSlot(record: ExerciseRecord): import('@haltere/engine').ExerciseSlot {
  const contributions: Record<string, number> = {};
  for (const m of record.muscles) contributions[m.muscleId] = m.volumeContribution;
  return {
    id: record.id,
    name: record.names['en'] ?? record.slug,
    contributions,
    minutesPerSet: (record.cost.workSecondsPerSet + record.cost.restSecondsDefault) / 60,
    pattern: record.pattern,
    equipment: record.equipment,
    heavyCapable: record.classification.jointCount === 'multi',
    systemicCost: record.cost.systemicCost,
  };
}

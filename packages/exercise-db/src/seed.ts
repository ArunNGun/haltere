/**
 * Seed catalogue.
 *
 * Deliberately small and hand-checked. The real catalogue comes from the wger API (861 exercises,
 * per-row CC licences, machine-readable via `license_id`) plus free-exercise-db's JSON with its
 * image directories DELETED - its Unlicense grant is licence laundering, since the upstream
 * maintainer states plainly "I actually have no idea where the images are from".
 *
 * Contributions follow the fractional convention per exercise rather than as a flat constant.
 * Every one is `editorial` grade: the roles are biomechanically derivable but UBERON's
 * origin/insertion axioms are dbpedia-scraped and incomplete (vastus lateralis has zero).
 */

import type { ExerciseRecord } from './schema.js';

const OWN: ExerciseRecord['provenance'] = {
  licenseSpdx: 'CC0-1.0',
  sourceProject: 'haltere',
};

function ex(
  id: string,
  slug: string,
  name: string,
  pattern: ExerciseRecord['pattern'],
  equipment: ExerciseRecord['equipment'],
  muscles: readonly [string, number, ExerciseRecord['muscles'][number]['role']][],
  cost: { work: number; rest: number },
  opts: Partial<{
    jointCount: 'single' | 'multi';
    unilateral: boolean;
    perLimb: boolean;
    barMassKg: number;
    technicalDemand: 1 | 2 | 3 | 4 | 5;
  }> = {},
): ExerciseRecord {
  return {
    id,
    slug,
    names: { en: name },
    provenance: OWN,
    pattern,
    equipment,
    muscles: muscles.map(([muscleId, volumeContribution, role]) => ({
      muscleId,
      role,
      volumeContribution,
      evidence: 'editorial' as const,
    })),
    classification: {
      jointCount: opts.jointCount ?? 'multi',
      kineticChain: equipment === 'machine' || equipment === 'cable' ? 'open' : 'closed',
      unilateral: opts.unilateral ?? false,
    },
    loading: {
      ...(opts.barMassKg !== undefined ? { barMassKg: opts.barMassKg } : {}),
      ...(opts.perLimb !== undefined ? { perLimb: opts.perLimb } : {}),
    },
    cost: {
      workSecondsPerSet: cost.work,
      restSecondsDefault: cost.rest,
      systemicCost: 1.0,
      evidence: 'editorial',
    },
    skill: { technicalDemand: opts.technicalDemand ?? 2, evidence: 'editorial' },
  };
}

export const SEED_EXERCISES: readonly ExerciseRecord[] = [
  ex('bb-bench', 'barbell-bench-press', 'Barbell bench press', 'horizontalPush', 'barbell',
    [['chest', 1.0, 'primary_mover'], ['frontDelt', 0.5, 'secondary_mover'], ['triceps', 0.5, 'secondary_mover']],
    { work: 40, rest: 180 }, { barMassKg: 20, technicalDemand: 3 }),

  ex('incline-db-press', 'incline-dumbbell-press', 'Incline dumbbell press', 'horizontalPush', 'dumbbell',
    [['chest', 1.0, 'primary_mover'], ['frontDelt', 0.5, 'secondary_mover'], ['triceps', 0.5, 'secondary_mover']],
    { work: 40, rest: 150 }, { perLimb: true }),

  ex('cable-fly', 'cable-fly', 'Cable fly', 'isolation', 'cable',
    [['chest', 1.0, 'primary_mover']],
    { work: 35, rest: 90 }, { jointCount: 'single', technicalDemand: 1 }),

  ex('pullup', 'weighted-pull-up', 'Weighted pull-up', 'verticalPull', 'bodyweight',
    [['lats', 1.0, 'primary_mover'], ['midBack', 0.5, 'secondary_mover'], ['biceps', 0.5, 'secondary_mover']],
    { work: 35, rest: 180 }, { technicalDemand: 3 }),

  ex('cs-row', 'chest-supported-row', 'Chest-supported row', 'horizontalPull', 'machine',
    [['midBack', 1.0, 'primary_mover'], ['lats', 1.0, 'primary_mover'], ['biceps', 0.5, 'secondary_mover'], ['rearDelt', 0.5, 'secondary_mover']],
    { work: 40, rest: 150 }),

  ex('lat-pulldown', 'lat-pulldown', 'Lat pulldown', 'verticalPull', 'cable',
    [['lats', 1.0, 'primary_mover'], ['biceps', 0.5, 'secondary_mover']],
    { work: 40, rest: 90 }),

  ex('back-squat', 'barbell-back-squat', 'Barbell back squat', 'squat', 'barbell',
    [['quads', 1.0, 'primary_mover'], ['glutes', 1.0, 'primary_mover'], ['spinalErectors', 0.5, 'stabilizer']],
    { work: 45, rest: 210 }, { barMassKg: 20, technicalDemand: 4 }),

  ex('leg-press', 'leg-press', 'Leg press', 'squat', 'machine',
    [['quads', 1.0, 'primary_mover'], ['glutes', 0.5, 'secondary_mover']],
    { work: 45, rest: 150 }, { technicalDemand: 1 }),

  ex('leg-extension', 'leg-extension', 'Leg extension', 'isolation', 'machine',
    [['quads', 1.0, 'primary_mover']],
    { work: 35, rest: 90 }, { jointCount: 'single', technicalDemand: 1 }),

  ex('rdl', 'romanian-deadlift', 'Romanian deadlift', 'hinge', 'barbell',
    [['hamstrings', 1.0, 'primary_mover'], ['glutes', 1.0, 'primary_mover'], ['spinalErectors', 0.5, 'stabilizer']],
    { work: 40, rest: 180 }, { barMassKg: 20, technicalDemand: 4 }),

  ex('leg-curl', 'seated-leg-curl', 'Seated leg curl', 'isolation', 'machine',
    [['hamstrings', 1.0, 'primary_mover']],
    { work: 35, rest: 90 }, { jointCount: 'single', technicalDemand: 1 }),

  ex('hip-thrust', 'barbell-hip-thrust', 'Barbell hip thrust', 'hinge', 'barbell',
    [['glutes', 1.0, 'primary_mover'], ['hamstrings', 0.5, 'secondary_mover']],
    { work: 40, rest: 90 }, { barMassKg: 20, technicalDemand: 2 }),

  ex('ohp', 'overhead-press', 'Overhead press', 'verticalPush', 'barbell',
    [['frontDelt', 1.0, 'primary_mover'], ['triceps', 0.5, 'secondary_mover'], ['sideDelt', 0.5, 'secondary_mover']],
    { work: 35, rest: 150 }, { barMassKg: 20, technicalDemand: 3 }),

  ex('lateral-raise', 'lateral-raise', 'Lateral raise', 'isolation', 'dumbbell',
    [['sideDelt', 1.0, 'primary_mover']],
    { work: 35, rest: 70 }, { jointCount: 'single', perLimb: true, technicalDemand: 2 }),

  ex('rear-delt-fly', 'rear-delt-fly', 'Rear-delt fly', 'isolation', 'cable',
    [['rearDelt', 1.0, 'primary_mover']],
    { work: 35, rest: 70 }, { jointCount: 'single', technicalDemand: 2 }),

  ex('cable-curl', 'cable-curl', 'Cable curl', 'isolation', 'cable',
    [['biceps', 1.0, 'primary_mover']],
    { work: 35, rest: 70 }, { jointCount: 'single', technicalDemand: 1 }),

  ex('pushdown', 'triceps-pushdown', 'Triceps pushdown', 'isolation', 'cable',
    [['triceps', 1.0, 'primary_mover']],
    { work: 35, rest: 70 }, { jointCount: 'single', technicalDemand: 1 }),

  ex('calf-raise', 'standing-calf-raise', 'Standing calf raise', 'isolation', 'machine',
    [['calves', 1.0, 'primary_mover']],
    { work: 35, rest: 70 }, { jointCount: 'single', technicalDemand: 1 }),
];

export const EXERCISE_BY_ID: ReadonlyMap<string, ExerciseRecord> = new Map(
  SEED_EXERCISES.map((e) => [e.id, e]),
);

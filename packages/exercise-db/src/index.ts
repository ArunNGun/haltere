/**
 * @haltere/exercise-db
 *
 * Exercise schema and seed catalogue. Apache-2.0.
 *
 * The schema is the interesting part: per-asset licence fields and per-field evidence grades are
 * first-class, because mixing Unlicense text, CC-BY-SA media and public-domain standards is
 * legally fine only if you can render correct attribution, and retrofitting that is expensive.
 */

export * from './schema.js';
export * from './muscles.js';
export * from './seed.js';
export * from './catalog.js';

import { toExerciseSlot } from './schema.js';
import { SEED_EXERCISES, EXERCISE_BY_ID as SEED_BY_ID } from './seed.js';
import { CATALOG_EXERCISES, CATALOG_BY_ID } from './catalog.js';
import type { ExerciseRecord } from './schema.js';

/** The seed catalogue in the shape the Allocator consumes. */
export const SEED_SLOTS = SEED_EXERCISES.map(toExerciseSlot);

/**
 * All exercises: hand-curated seed (18) + free-exercise-db catalog (715).
 * Seed entries take precedence — catalog entries with duplicate IDs are excluded (already
 * filtered at generation time, but the guard is here for safety).
 */
export const ALL_EXERCISES: readonly ExerciseRecord[] = [
  ...SEED_EXERCISES,
  ...CATALOG_EXERCISES,
];

export const ALL_BY_ID: ReadonlyMap<string, ExerciseRecord> = new Map([
  ...CATALOG_BY_ID,
  ...SEED_BY_ID, // seed wins on collision
]);

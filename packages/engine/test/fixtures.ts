import type { ExerciseSlot } from '../src/types.js';

/**
 * The catalogue used in the design document's worked example. Contributions follow the fractional
 * convention (direct 1.0, indirect 0.5) but per-exercise rather than as a flat constant.
 */
export const SLOTS: readonly ExerciseSlot[] = [
  { id: 'bb-bench', name: 'Barbell bench press', pattern: 'horizontalPush', equipment: 'barbell', minutesPerSet: 3.7, heavyCapable: true, contributions: { chest: 1.0, frontDelt: 0.5, triceps: 0.5 } },
  { id: 'incline-db', name: 'Incline DB press', pattern: 'horizontalPush', equipment: 'dumbbell', minutesPerSet: 3.2, contributions: { chest: 1.0, frontDelt: 0.5, triceps: 0.5 } },
  { id: 'cable-fly', name: 'Cable fly', pattern: 'isolation', equipment: 'cable', minutesPerSet: 2.0, heavyCapable: false, contributions: { chest: 1.0 } },
  { id: 'pullup', name: 'Weighted pull-up', pattern: 'verticalPull', equipment: 'bodyweight', minutesPerSet: 3.7, heavyCapable: true, contributions: { lats: 1.0, biceps: 0.5, midBack: 0.5 } },
  { id: 'cs-row', name: 'Chest-supported row', pattern: 'horizontalPull', equipment: 'machine', minutesPerSet: 3.2, heavyCapable: true, contributions: { midBack: 1.0, lats: 1.0, biceps: 0.5, rearDelt: 0.5 } },
  { id: 'lat-pulldown', name: 'Lat pulldown', pattern: 'verticalPull', equipment: 'cable', minutesPerSet: 2.7, contributions: { lats: 1.0, biceps: 0.5 } },
  { id: 'back-squat', name: 'Back squat', pattern: 'squat', equipment: 'barbell', minutesPerSet: 4.2, heavyCapable: true, contributions: { quads: 1.0, glutes: 1.0, spinalErectors: 0.5 } },
  { id: 'leg-press', name: 'Leg press', pattern: 'squat', equipment: 'machine', minutesPerSet: 3.2, contributions: { quads: 1.0, glutes: 0.5 } },
  { id: 'leg-ext', name: 'Leg extension', pattern: 'isolation', equipment: 'machine', minutesPerSet: 2.0, heavyCapable: false, contributions: { quads: 1.0 } },
  { id: 'rdl', name: 'Romanian deadlift', pattern: 'hinge', equipment: 'barbell', minutesPerSet: 3.7, heavyCapable: true, contributions: { hamstrings: 1.0, glutes: 1.0, spinalErectors: 0.5 } },
  { id: 'leg-curl', name: 'Seated leg curl', pattern: 'isolation', equipment: 'machine', minutesPerSet: 2.0, heavyCapable: false, contributions: { hamstrings: 1.0 } },
  { id: 'hip-thrust', name: 'Hip thrust', pattern: 'hinge', equipment: 'barbell', minutesPerSet: 2.7, contributions: { glutes: 1.0 } },
  { id: 'ohp', name: 'Overhead press', pattern: 'verticalPush', equipment: 'barbell', minutesPerSet: 3.2, heavyCapable: true, contributions: { frontDelt: 1.0, triceps: 0.5, sideDelt: 0.5 } },
  { id: 'lat-raise', name: 'Lateral raise', pattern: 'isolation', equipment: 'dumbbell', minutesPerSet: 1.75, heavyCapable: false, contributions: { sideDelt: 1.0 } },
  { id: 'rear-fly', name: 'Rear-delt fly', pattern: 'isolation', equipment: 'cable', minutesPerSet: 1.75, heavyCapable: false, contributions: { rearDelt: 1.0 } },
  { id: 'curl', name: 'Cable curl', pattern: 'isolation', equipment: 'cable', minutesPerSet: 1.75, heavyCapable: false, contributions: { biceps: 1.0 } },
  { id: 'pushdown', name: 'Triceps pushdown', pattern: 'isolation', equipment: 'cable', minutesPerSet: 1.75, heavyCapable: false, contributions: { triceps: 1.0 } },
  { id: 'calf-raise', name: 'Calf raise', pattern: 'isolation', equipment: 'machine', minutesPerSet: 1.75, heavyCapable: false, contributions: { calves: 1.0 } },
];

export const UPPER = ['horizontalPush', 'verticalPush', 'horizontalPull', 'verticalPull', 'isolation'] as const;
export const LOWER = ['squat', 'hinge', 'lunge', 'isolation'] as const;

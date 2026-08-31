/**
 * The muscle vocabulary.
 *
 * UBERON (CC-BY-3.0) is the primary ID space, with FMA (CC-BY-4.0) as the fallback for the muscle
 * heads UBERON lacks. Bootstrap list from HuBMAP HRA ASCT+B muscular-system v1.4 (CC-BY-4.0).
 *
 * Deliberately NOT used: SNOMED CT. It is the only vocabulary that models muscle-to-joint-action,
 * and its licence requires fees for web and mobile use and is not sublicensable to forks, which
 * is structurally incompatible with an open-source project.
 */

export interface Muscle {
  readonly id: string;
  readonly label: string;
  readonly group: MuscleGroup;
  readonly uberonId?: string;
  readonly fmaId?: string;
  /** Muscles that cross two joints, where the other joint's position changes operating length. */
  readonly biarticular?: boolean;
}

export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'trunk';

export const MUSCLES: readonly Muscle[] = [
  { id: 'chest', label: 'Chest', group: 'chest', uberonId: 'UBERON:0001495' },
  { id: 'lats', label: 'Lats', group: 'back', uberonId: 'UBERON:0001102' },
  { id: 'midBack', label: 'Mid-back', group: 'back', uberonId: 'UBERON:0001103' },
  { id: 'spinalErectors', label: 'Spinal erectors', group: 'trunk', uberonId: 'UBERON:0001496' },
  { id: 'traps', label: 'Traps', group: 'back', uberonId: 'UBERON:0001099' },
  { id: 'frontDelt', label: 'Front delt', group: 'shoulders', fmaId: 'FMA:32521' },
  { id: 'sideDelt', label: 'Side delt', group: 'shoulders', fmaId: 'FMA:32522' },
  { id: 'rearDelt', label: 'Rear delt', group: 'shoulders', fmaId: 'FMA:32523' },
  { id: 'biceps', label: 'Biceps', group: 'arms', uberonId: 'UBERON:0001507', biarticular: true },
  { id: 'triceps', label: 'Triceps', group: 'arms', uberonId: 'UBERON:0001509', biarticular: true },
  { id: 'forearms', label: 'Forearms', group: 'arms' },
  { id: 'quads', label: 'Quads', group: 'legs', uberonId: 'UBERON:0001377' },
  { id: 'hamstrings', label: 'Hamstrings', group: 'legs', uberonId: 'UBERON:0001374', biarticular: true },
  { id: 'glutes', label: 'Glutes', group: 'legs', uberonId: 'UBERON:0001369' },
  { id: 'calves', label: 'Calves', group: 'legs', uberonId: 'UBERON:0001386', biarticular: true },
  { id: 'abs', label: 'Abs', group: 'trunk', uberonId: 'UBERON:0001497' },
];

export const MUSCLE_BY_ID: ReadonlyMap<string, Muscle> = new Map(MUSCLES.map((m) => [m.id, m]));

export function muscleLabel(id: string): string {
  return MUSCLE_BY_ID.get(id)?.label ?? id;
}

export function musclesInGroup(group: MuscleGroup): readonly Muscle[] {
  return MUSCLES.filter((m) => m.group === group);
}

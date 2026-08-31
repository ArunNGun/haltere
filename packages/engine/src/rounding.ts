/**
 * Loadable weight. Where continuous prescriptions meet a discrete world.
 *
 * Two of the most-cited algorithmic complaints in this market are rounding failures. One product
 * prescribes 0.1 kg increases on machines with 5 kg stacks. Another prescribes "34 reps on a
 * lateral raise" because it could not find a load step. Both are the same bug.
 *
 * A competitor's developer has confirmed an undocumented bias in their solver "towards dropping 1
 * (and only 1) rep over constantly changing tiny plates". That instinct is right. We make it
 * explicit rather than hidden, and the Ledger says which rung of the ladder we took.
 */

import { param } from './evidence.js';
import type { EquipmentKind, GymProfile } from './types.js';

/** Above this relative step, prefer adding a rep to adding load. */
export const COARSE_STEP_THRESHOLD = param('rounding.coarseStepThreshold', 0.03, {
  tier: 'C',
  source: 'Editorial prior.',
  note: 'A 3% jump on a small-muscle isolation lift is a large real increase.',
}, { editable: true });

/** Below this relative error, plain rounding is fine. */
export const FINE_STEP_THRESHOLD = param('rounding.fineStepThreshold', 0.015, {
  tier: 'C',
  source: 'Editorial prior.',
}, { editable: true });

export const METRIC_GYM: GymProfile = {
  id: 'metric-commercial',
  name: 'Commercial gym (metric)',
  units: 'kg',
  barMass: 20,
  plates: [1.25, 2.5, 5, 10, 15, 20, 25],
  dumbbells: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 45, 50],
  stackIncrement: 5,
  stackMicro: [1.25, 2.5],
  hasMicroplates: false,
  availableEquipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'smith'],
};

export const IMPERIAL_GYM: GymProfile = {
  id: 'imperial-commercial',
  name: 'Commercial gym (lb)',
  units: 'lb',
  barMass: 45,
  plates: [2.5, 5, 10, 25, 35, 45],
  dumbbells: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 90, 100],
  stackIncrement: 10,
  stackMicro: [5],
  hasMicroplates: false,
  availableEquipment: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'smith'],
};

const MICROPLATES_METRIC = [0.25, 0.5, 0.75, 1.0];
const MICROPLATES_IMPERIAL = [0.25, 0.5, 0.75, 1.0];

/**
 * Enumerate achievable barbell loads.
 *
 * Subset-sum over plate pairs. Capped for sanity; a gym with unlimited plates still only needs a
 * few hundred distinct loads.
 */
function barbellLattice(profile: GymProfile, max: number): number[] {
  const denominations = [...profile.plates];
  if (profile.hasMicroplates) {
    denominations.push(...(profile.units === 'kg' ? MICROPLATES_METRIC : MICROPLATES_IMPERIAL));
  }
  denominations.sort((a, b) => a - b);

  const reachable = new Set<number>([profile.barMass]);
  let frontier = new Set<number>([profile.barMass]);

  // Breadth-first over "add one pair of plates", bounded by max load.
  for (let depth = 0; depth < 24 && frontier.size > 0; depth += 1) {
    const next = new Set<number>();
    for (const load of frontier) {
      for (const d of denominations) {
        const candidate = round6(load + 2 * d);
        if (candidate <= max && !reachable.has(candidate)) {
          reachable.add(candidate);
          next.add(candidate);
        }
      }
    }
    frontier = next;
    if (reachable.size > 4000) break;
  }
  return [...reachable].sort((a, b) => a - b);
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

function stackLattice(profile: GymProfile, max: number): number[] {
  const out: number[] = [];
  for (let w = profile.stackIncrement; w <= max; w += profile.stackIncrement) {
    out.push(round6(w));
    for (const micro of profile.stackMicro ?? []) {
      const withMicro = round6(w + micro);
      if (withMicro <= max) out.push(withMicro);
    }
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

/**
 * The achievable loads for one exercise at this gym.
 *
 * Dumbbells and stacks snap to an enumerated list rather than a modulus, because increments are
 * non-uniform across the range. A 2.5 kg step below 20 kg becomes a 5 kg step above 40.
 */
export function loadableLoads(profile: GymProfile, equipment: EquipmentKind, max = 500): number[] {
  switch (equipment) {
    case 'barbell':
    case 'smith':
      return barbellLattice(profile, max);
    case 'dumbbell':
      return [...profile.dumbbells].sort((a, b) => a - b);
    case 'machine':
    case 'cable':
      return stackLattice(profile, max);
    case 'kettlebell':
      return [...profile.dumbbells].sort((a, b) => a - b);
    case 'band':
    case 'bodyweight':
      return [];
  }
}

export type RoundMode = 'nearest' | 'down' | 'up';

export function roundToLoadable(
  target: number,
  lattice: readonly number[],
  mode: RoundMode = 'nearest',
): number {
  if (lattice.length === 0) return target;
  const first = lattice[0]!;
  const last = lattice[lattice.length - 1]!;
  if (target <= first) return first;
  if (target >= last) return last;

  let below = first;
  let above = last;
  for (const l of lattice) {
    if (l <= target) below = l;
    if (l >= target) {
      above = l;
      break;
    }
  }
  if (mode === 'down') return below;
  if (mode === 'up') return above;
  return target - below <= above - target ? below : above;
}

/** The smallest step up from a given load at this gym. */
export function nextStepUp(current: number, lattice: readonly number[]): number | null {
  for (const l of lattice) if (l > current + 1e-9) return l;
  return null;
}

export type LadderRung =
  | 'round'
  | 'add-rep'
  | 'reduce-rir'
  | 'add-set'
  | 'suggest-finer-variant'
  | 'suggest-microplates';

export interface ProgressionStep {
  readonly rung: LadderRung;
  readonly load: number;
  readonly reps: number;
  readonly targetRir: number;
  /** Plain-English reason, for the Ledger. */
  readonly reason: string;
}

/**
 * The fallback ladder.
 *
 * When the desired increment is not achievable, descend rather than emitting nonsense. The rung
 * taken is recorded so the user can see why their load did not move.
 */
export function progressionLadder(args: {
  currentLoad: number;
  currentReps: number;
  targetRir: number;
  repRange: readonly [number, number];
  lattice: readonly number[];
  hasMicroplates: boolean;
  hasFinerVariant?: boolean;
  timeBudgetAllowsAnotherSet?: boolean;
}): ProgressionStep {
  const { currentLoad, currentReps, targetRir, repRange, lattice } = args;
  const [minReps, maxReps] = repRange;
  const step = nextStepUp(currentLoad, lattice);

  if (step !== null) {
    const relative = (step - currentLoad) / Math.max(1, currentLoad);
    if (relative <= FINE_STEP_THRESHOLD) {
      return {
        rung: 'round',
        load: step,
        reps: Math.max(minReps, Math.min(maxReps, currentReps)),
        targetRir,
        reason: `Next loadable step is +${fmt(step - currentLoad)} (${(relative * 100).toFixed(1)}%), which is a fine increment here.`,
      };
    }
    if (relative <= COARSE_STEP_THRESHOLD) {
      return {
        rung: 'round',
        load: step,
        reps: minReps,
        targetRir,
        reason: `Adding ${fmt(step - currentLoad)} and dropping to the bottom of the rep range.`,
      };
    }
  }

  if (currentReps < maxReps) {
    return {
      rung: 'add-rep',
      load: currentLoad,
      reps: currentReps + 1,
      targetRir,
      reason:
        step === null
          ? 'No heavier load is available at this gym, so we add a rep instead.'
          : `The next step up is +${fmt(step - currentLoad)}, a ${(((step - currentLoad) / currentLoad) * 100).toFixed(0)}% jump. Adding a rep is the smaller increase.`,
    };
  }

  if (targetRir > 0) {
    return {
      rung: 'reduce-rir',
      load: currentLoad,
      reps: currentReps,
      targetRir: targetRir - 1,
      reason: 'Top of the rep range reached. Taking this one closer to failure instead.',
    };
  }

  if (args.timeBudgetAllowsAnotherSet) {
    return {
      rung: 'add-set',
      load: currentLoad,
      reps: minReps,
      targetRir,
      reason: 'Rep range and effort are both maxed out, and there is time for another set.',
    };
  }

  if (!args.hasMicroplates && step !== null) {
    return {
      rung: 'suggest-microplates',
      load: currentLoad,
      reps: currentReps,
      targetRir,
      reason: `Micro-plates would let you add about 1-2% here instead of ${(((step - currentLoad) / currentLoad) * 100).toFixed(0)}%.`,
    };
  }

  return {
    rung: 'suggest-finer-variant',
    load: currentLoad,
    reps: currentReps,
    targetRir,
    reason: 'This exercise has run out of usable increments. A variant with finer loading would progress better.',
  };
}

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
}

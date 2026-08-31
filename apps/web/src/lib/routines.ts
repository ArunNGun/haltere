export interface RoutineExercise {
  exerciseId: string;
  name: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  targetRir: number;
}

export interface RoutineDay {
  id: string;
  name: string;
  exercises: RoutineExercise[];
}

export interface Routine {
  id: string;
  name: string;
  description: string;
  days: RoutineDay[];
}

export interface CustomExercise {
  id: string;
  name: string;
  muscleGroup?: string;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

const CUSTOM_EX_KEY = 'haltere:custom-exercises';

export function loadCustomExercises(): CustomExercise[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(window.localStorage.getItem(CUSTOM_EX_KEY) ?? '[]') as CustomExercise[];
  } catch {
    return [];
  }
}

export function saveCustomExercises(exercises: CustomExercise[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_EX_KEY, JSON.stringify(exercises));
  } catch {}
}

export const DEFAULT_ROUTINES: Routine[] = [
  {
    id: 'aesthetic-6day',
    name: '6-Day Aesthetic',
    description: '6 days · wide shoulders + V-taper + upper chest · 2× per muscle · double progression',
    days: [
      {
        id: 'aes-mon',
        name: 'Chest + Shoulders A',
        exercises: [
          { exerciseId: 'incline-db-press',            name: 'Incline dumbbell press',       sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'bb-bench',                    name: 'Flat barbell / Smith press',    sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'cable-fly',                   name: 'Cable fly',                     sets: 2, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'dumbbell-shoulder-press',     name: 'Seated DB / Smith shoulder press', sets: 3, repsMin: 6, repsMax: 10, targetRir: 2 },
          { exerciseId: 'lateral-raise',               name: 'Cable lateral raise',           sets: 4, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'cable-seated-lateral-raise',  name: 'Machine lateral raise',         sets: 2, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'rear-delt-fly',               name: 'Reverse pec deck',              sets: 2, repsMin: 12, repsMax: 20, targetRir: 1 },
        ],
      },
      {
        id: 'aes-tue',
        name: 'Back + Biceps + Forearms A',
        exercises: [
          { exerciseId: 'pullup',                      name: 'Pull-ups / Lat pulldown',       sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'cs-row',                      name: 'Chest-supported row',           sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'lat-pulldown',                name: 'Single-arm lat pulldown',       sets: 2, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'seated-cable-rows',           name: 'Seated cable row',              sets: 2, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'straight-arm-pulldown',       name: 'Straight-arm pulldown',         sets: 2, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'incline-dumbbell-curl',       name: 'Incline dumbbell curl',         sets: 3, repsMin: 8,  repsMax: 12, targetRir: 1 },
          { exerciseId: 'alternate-hammer-curl',       name: 'Hammer curl',                   sets: 3, repsMin: 8,  repsMax: 12, targetRir: 1 },
          { exerciseId: 'palms-up-barbell-wrist-curl-over-a-bench', name: 'Wrist curl',       sets: 2, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'palms-down-wrist-curl-over-a-bench',       name: 'Reverse wrist curl', sets: 2, repsMin: 12, repsMax: 20, targetRir: 1 },
        ],
      },
      {
        id: 'aes-wed',
        name: 'Legs + Abs A',
        exercises: [
          { exerciseId: 'hack-squat',                  name: 'Hack squat / Back squat',       sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'rdl',                         name: 'Romanian deadlift',             sets: 3, repsMin: 6,  repsMax: 10, targetRir: 2 },
          { exerciseId: 'leg-press',                   name: 'Leg press',                     sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'leg-curl',                    name: 'Seated / lying leg curl',       sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'leg-extension',               name: 'Leg extension',                 sets: 2, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'calf-raise',                  name: 'Standing calf raise',           sets: 4, repsMin: 8,  repsMax: 15, targetRir: 1 },
          { exerciseId: 'hanging-leg-raise',           name: 'Hanging leg raise',             sets: 3, repsMin: 8,  repsMax: 15, targetRir: 1 },
          { exerciseId: 'cable-crunch',                name: 'Cable crunch',                  sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
      {
        id: 'aes-thu',
        name: 'Chest + Shoulders B + Triceps',
        exercises: [
          { exerciseId: 'smith-machine-incline-bench-press', name: 'Incline Smith press',     sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'machine-bench-press',         name: 'Machine chest press',           sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'cable-fly',                   name: 'Low-to-high cable fly',         sets: 2, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'machine-shoulder-military-press', name: 'Machine shoulder press',    sets: 2, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'lateral-raise',               name: 'Cable lateral raise',           sets: 4, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'rear-delt-fly',               name: 'Rear-delt cable fly',           sets: 3, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'cable-rope-overhead-triceps-extension', name: 'Overhead cable triceps extension', sets: 3, repsMin: 8, repsMax: 12, targetRir: 1 },
          { exerciseId: 'pushdown',                    name: 'Rope pushdown',                 sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
      {
        id: 'aes-fri',
        name: 'Back + Arms + Forearms B',
        exercises: [
          { exerciseId: 'lat-pulldown',                name: 'Neutral-grip lat pulldown',     sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 't-bar-row-with-handle',       name: 'T-bar / machine row',           sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'seated-cable-rows',           name: 'One-arm cable row',             sets: 2, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'straight-arm-pulldown',       name: 'Machine pullover / straight-arm pulldown', sets: 2, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'rear-delt-fly',               name: 'Reverse pec deck',              sets: 3, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'ez-bar-curl',                 name: 'EZ-bar curl',                   sets: 3, repsMin: 6,  repsMax: 10, targetRir: 1 },
          { exerciseId: 'preacher-curl',               name: 'Preacher curl',                 sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'pushdown',                    name: 'Cable triceps extension',       sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'cable-rope-overhead-triceps-extension', name: 'Rope pushdown',       sets: 2, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'alternate-hammer-curl',       name: 'Hammer curl',                   sets: 2, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'reverse-barbell-curl',        name: 'Reverse curl',                  sets: 2, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
      {
        id: 'aes-sat',
        name: 'Legs + Shoulders + Abs B',
        exercises: [
          { exerciseId: 'split-squat-with-dumbbells',  name: 'Bulgarian split squat',         sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'leg-press',                   name: 'Leg press',                     sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'rdl',                         name: 'Romanian deadlift',             sets: 3, repsMin: 8,  repsMax: 12, targetRir: 2 },
          { exerciseId: 'leg-curl',                    name: 'Leg curl',                      sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'leg-extension',               name: 'Leg extension',                 sets: 2, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'barbell-seated-calf-raise',   name: 'Seated calf raise',             sets: 4, repsMin: 10, repsMax: 20, targetRir: 1 },
          { exerciseId: 'lateral-raise',               name: 'Cable lateral raise',           sets: 4, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'rear-delt-fly',               name: 'Reverse pec deck',              sets: 2, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'hanging-leg-raise',           name: 'Hanging leg raise',             sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'cable-crunch',                name: 'Cable crunch',                  sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
    ],
  },
];

const STORAGE_KEY = 'haltere:routines';

export function loadRoutines(): Routine[] {
  if (typeof window === 'undefined') return DEFAULT_ROUTINES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROUTINES;
    const parsed = JSON.parse(raw) as Routine[];
    return parsed.length > 0 ? parsed : DEFAULT_ROUTINES;
  } catch {
    return DEFAULT_ROUTINES;
  }
}

export function saveRoutines(routines: Routine[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(routines));
  } catch {
    // storage quota exceeded — degrade silently
  }
}

export function findDay(routines: Routine[], dayId: string): RoutineDay | null {
  for (const r of routines) {
    const day = r.days.find((d) => d.id === dayId);
    if (day) return day;
  }
  return null;
}

export function findRoutineByDayId(routines: Routine[], dayId: string): Routine | null {
  return routines.find((r) => r.days.some((d) => d.id === dayId)) ?? null;
}

// ── Active routine enrollment ──────────────────────────────────────────────

const ACTIVE_ROUTINE_KEY = 'haltere:active-routine';

export function loadActiveRoutineId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_ROUTINE_KEY);
  } catch {
    return null;
  }
}

export function saveActiveRoutineId(id: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (id === null) window.localStorage.removeItem(ACTIVE_ROUTINE_KEY);
    else window.localStorage.setItem(ACTIVE_ROUTINE_KEY, id);
  } catch {}
}

// ── Day rotation ──────────────────────────────────────────────────────────

const DAY_PROGRESS_KEY = 'haltere:day-progress';

function loadDayProgress(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DAY_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function saveDayProgress(progress: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAY_PROGRESS_KEY, JSON.stringify(progress));
  } catch {}
}

export function getNextDayIndex(routineId: string, totalDays: number): number {
  if (totalDays <= 0) return 0;
  const progress = loadDayProgress();
  return (progress[routineId] ?? 0) % totalDays;
}

export function advanceDayIndex(routineId: string, totalDays: number): void {
  if (totalDays <= 0) return;
  const progress = loadDayProgress();
  progress[routineId] = ((progress[routineId] ?? 0) + 1) % totalDays;
  saveDayProgress(progress);
}

// ── User profile ──────────────────────────────────────────────────────────

export interface UserProfile {
  units: 'kg' | 'lb';
  bodyWeightKg: number | null;
  gender: 'male' | 'female' | 'other' | null;
  heightCm: number | null;
}

const PROFILE_DEFAULTS: UserProfile = { units: 'kg', bodyWeightKg: null, gender: null, heightCm: null };

const PROFILE_KEY = 'haltere:profile';

export function loadUserProfile(): UserProfile {
  if (typeof window === 'undefined') return { ...PROFILE_DEFAULTS };
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...PROFILE_DEFAULTS };
    const p = JSON.parse(raw) as Partial<UserProfile>;
    return {
      units: p.units ?? 'kg',
      bodyWeightKg: p.bodyWeightKg ?? null,
      gender: p.gender ?? null,
      heightCm: p.heightCm ?? null,
    };
  } catch {
    return { ...PROFILE_DEFAULTS };
  }
}

export function isProfileComplete(p: UserProfile): boolean {
  return p.bodyWeightKg !== null && p.gender !== null && p.heightCm !== null;
}

export function saveUserProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {}
}

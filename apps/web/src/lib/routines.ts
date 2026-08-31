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
    id: 'ppl',
    name: 'Push Pull Legs',
    description: '3 days · chest/shoulders/triceps, back/biceps, quads/hamstrings/glutes',
    days: [
      {
        id: 'ppl-push',
        name: 'Push',
        exercises: [
          { exerciseId: 'bb-bench', name: 'Barbell bench press', sets: 4, repsMin: 6, repsMax: 10, targetRir: 2 },
          { exerciseId: 'ohp', name: 'Overhead press', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'incline-db-press', name: 'Incline dumbbell press', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'cable-fly', name: 'Cable fly', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'lateral-raise', name: 'Lateral raise', sets: 3, repsMin: 12, repsMax: 20, targetRir: 1 },
          { exerciseId: 'pushdown', name: 'Triceps pushdown', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
        ],
      },
      {
        id: 'ppl-pull',
        name: 'Pull',
        exercises: [
          { exerciseId: 'pullup', name: 'Weighted pull-up', sets: 4, repsMin: 5, repsMax: 8, targetRir: 2 },
          { exerciseId: 'cs-row', name: 'Chest-supported row', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'lat-pulldown', name: 'Lat pulldown', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'rear-delt-fly', name: 'Rear-delt fly', sets: 3, repsMin: 15, repsMax: 20, targetRir: 1 },
          { exerciseId: 'cable-curl', name: 'Cable curl', sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
      {
        id: 'ppl-legs',
        name: 'Legs',
        exercises: [
          { exerciseId: 'back-squat', name: 'Barbell back squat', sets: 4, repsMin: 6, repsMax: 10, targetRir: 2 },
          { exerciseId: 'rdl', name: 'Romanian deadlift', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'leg-press', name: 'Leg press', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'leg-curl', name: 'Seated leg curl', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'leg-extension', name: 'Leg extension', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'calf-raise', name: 'Standing calf raise', sets: 4, repsMin: 12, repsMax: 20, targetRir: 1 },
        ],
      },
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    description: '4 days · Mon/Tue/Thu/Fri, alternating upper and lower body',
    days: [
      {
        id: 'ul-upper-a',
        name: 'Upper A',
        exercises: [
          { exerciseId: 'bb-bench', name: 'Barbell bench press', sets: 4, repsMin: 6, repsMax: 10, targetRir: 2 },
          { exerciseId: 'pullup', name: 'Weighted pull-up', sets: 4, repsMin: 5, repsMax: 8, targetRir: 2 },
          { exerciseId: 'ohp', name: 'Overhead press', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'cs-row', name: 'Chest-supported row', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'cable-curl', name: 'Cable curl', sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
          { exerciseId: 'pushdown', name: 'Triceps pushdown', sets: 3, repsMin: 10, repsMax: 15, targetRir: 1 },
        ],
      },
      {
        id: 'ul-lower-a',
        name: 'Lower A',
        exercises: [
          { exerciseId: 'back-squat', name: 'Barbell back squat', sets: 4, repsMin: 6, repsMax: 10, targetRir: 2 },
          { exerciseId: 'rdl', name: 'Romanian deadlift', sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'leg-extension', name: 'Leg extension', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'leg-curl', name: 'Seated leg curl', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'hip-thrust', name: 'Barbell hip thrust', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
        ],
      },
      {
        id: 'ul-upper-b',
        name: 'Upper B',
        exercises: [
          { exerciseId: 'incline-db-press', name: 'Incline dumbbell press', sets: 4, repsMin: 8, repsMax: 12, targetRir: 2 },
          { exerciseId: 'lat-pulldown', name: 'Lat pulldown', sets: 4, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'cable-fly', name: 'Cable fly', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'lateral-raise', name: 'Lateral raise', sets: 4, repsMin: 15, repsMax: 20, targetRir: 1 },
          { exerciseId: 'rear-delt-fly', name: 'Rear-delt fly', sets: 3, repsMin: 15, repsMax: 20, targetRir: 1 },
        ],
      },
      {
        id: 'ul-lower-b',
        name: 'Lower B',
        exercises: [
          { exerciseId: 'leg-press', name: 'Leg press', sets: 4, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'hip-thrust', name: 'Barbell hip thrust', sets: 3, repsMin: 10, repsMax: 15, targetRir: 2 },
          { exerciseId: 'rdl', name: 'Romanian deadlift', sets: 2, repsMin: 10, repsMax: 12, targetRir: 2 },
          { exerciseId: 'leg-curl', name: 'Seated leg curl', sets: 3, repsMin: 12, repsMax: 15, targetRir: 1 },
          { exerciseId: 'calf-raise', name: 'Standing calf raise', sets: 4, repsMin: 12, repsMax: 20, targetRir: 1 },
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

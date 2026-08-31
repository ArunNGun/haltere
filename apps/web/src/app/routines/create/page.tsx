'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ExercisePicker } from '@/components/ExercisePicker';
import { loadRoutines, saveRoutines, generateId, type Routine, type RoutineDay, type RoutineExercise } from '@/lib/routines';
import styles from './create.module.css';

interface BuilderExercise extends RoutineExercise {}

interface BuilderDay {
  id: string;
  name: string;
  exercises: BuilderExercise[];
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function ExerciseRow({
  ex,
  onChange,
  onDelete,
}: {
  ex: BuilderExercise;
  onChange: (patch: Partial<BuilderExercise>) => void;
  onDelete: () => void;
}) {
  return (
    <div className={styles.exRow}>
      <span className={styles.exName}>{ex.name}</span>
      <div className={styles.exControls}>
        <div className={styles.stepper}>
          <button type="button" className={styles.stepBtn} onClick={() => onChange({ sets: clamp(ex.sets - 1, 1, 10) })} aria-label="Decrease sets">−</button>
          <span className={`${styles.stepVal} num`}>{ex.sets}</span>
          <button type="button" className={styles.stepBtn} onClick={() => onChange({ sets: clamp(ex.sets + 1, 1, 10) })} aria-label="Increase sets">+</button>
        </div>
        <span className={styles.label}>sets</span>

        <div className={styles.repsWrap}>
          <input
            className={`${styles.repsInput} num`}
            type="text"
            inputMode="numeric"
            value={ex.repsMin}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) onChange({ repsMin: clamp(v, 1, 50) });
            }}
            aria-label="Min reps"
          />
          <span className={styles.repsDash}>–</span>
          <input
            className={`${styles.repsInput} num`}
            type="text"
            inputMode="numeric"
            value={ex.repsMax}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              if (!isNaN(v)) onChange({ repsMax: clamp(v, 1, 50) });
            }}
            aria-label="Max reps"
          />
        </div>
        <span className={styles.label}>reps</span>
      </div>
      <button type="button" className={styles.deleteExBtn} onClick={onDelete} aria-label={`Remove ${ex.name}`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

function DayCard({
  day,
  index,
  onChangeName,
  onAddExercise,
  onChangeExercise,
  onDeleteExercise,
  onDelete,
}: {
  day: BuilderDay;
  index: number;
  onChangeName: (name: string) => void;
  onAddExercise: () => void;
  onChangeExercise: (exId: string, patch: Partial<BuilderExercise>) => void;
  onDeleteExercise: (exId: string) => void;
  onDelete: () => void;
}) {
  return (
    <div className={styles.dayCard}>
      <div className={styles.dayHeader}>
        <span className={styles.dayNumber}>Day {index + 1}</span>
        <input
          className={styles.dayNameInput}
          type="text"
          placeholder="Day name, e.g. Push"
          value={day.name}
          onChange={(e) => onChangeName(e.target.value)}
          aria-label={`Name for day ${index + 1}`}
        />
        <button type="button" className={styles.deleteDayBtn} onClick={onDelete} aria-label={`Delete day ${index + 1}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <polyline points="3 6 5 6 21 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19 6l-1 14H6L5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M10 11v6M14 11v6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className={styles.exList}>
        {day.exercises.map((ex) => (
          <ExerciseRow
            key={ex.exerciseId}
            ex={ex}
            onChange={(patch) => onChangeExercise(ex.exerciseId, patch)}
            onDelete={() => onDeleteExercise(ex.exerciseId)}
          />
        ))}
        {day.exercises.length === 0 && (
          <p className={styles.emptyDay}>No exercises yet — add one below.</p>
        )}
      </div>

      <button type="button" className={styles.addExBtn} onClick={onAddExercise}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Add exercise
      </button>
    </div>
  );
}

export default function CreateRoutinePage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [days, setDays] = useState<BuilderDay[]>([
    { id: generateId('day'), name: '', exercises: [] },
  ]);
  const [pickerDayId, setPickerDayId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addDay = () => {
    setDays((prev) => [...prev, { id: generateId('day'), name: '', exercises: [] }]);
  };

  const deleteDay = (dayId: string) => {
    setDays((prev) => prev.filter((d) => d.id !== dayId));
  };

  const changeDayName = (dayId: string, dayName: string) => {
    setDays((prev) => prev.map((d) => (d.id === dayId ? { ...d, name: dayName } : d)));
  };

  const addExercise = (dayId: string, exerciseId: string, exerciseName: string) => {
    setDays((prev) =>
      prev.map((d) => {
        if (d.id !== dayId) return d;
        if (d.exercises.some((e) => e.exerciseId === exerciseId)) return d; // no dupe
        return {
          ...d,
          exercises: [
            ...d.exercises,
            { exerciseId, name: exerciseName, sets: 3, repsMin: 8, repsMax: 12, targetRir: 2 },
          ],
        };
      }),
    );
  };

  const changeExercise = (dayId: string, exerciseId: string, patch: Partial<BuilderExercise>) => {
    setDays((prev) =>
      prev.map((d) =>
        d.id !== dayId
          ? d
          : { ...d, exercises: d.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, ...patch } : e)) },
      ),
    );
  };

  const deleteExercise = (dayId: string, exerciseId: string) => {
    setDays((prev) =>
      prev.map((d) =>
        d.id !== dayId ? d : { ...d, exercises: d.exercises.filter((e) => e.exerciseId !== exerciseId) },
      ),
    );
  };

  const save = () => {
    const routineName = name.trim() || 'My Routine';
    const validDays: RoutineDay[] = days
      .filter((d) => d.exercises.length > 0)
      .map((d) => ({
        id: d.id,
        name: d.name.trim() || 'Day',
        exercises: d.exercises,
      }));

    if (validDays.length === 0) return;

    setSaving(true);
    const newRoutine: Routine = {
      id: generateId('routine'),
      name: routineName,
      description: `${validDays.length} ${validDays.length === 1 ? 'day' : 'days'}`,
      days: validDays,
    };
    const existing = loadRoutines();
    saveRoutines([...existing, newRoutine]);
    router.push('/routines');
  };

  const canSave = days.some((d) => d.exercises.length > 0);

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <Link href="/routines" className={styles.back}>← Routines</Link>
        <h1 className={styles.title}>New Routine</h1>
      </header>

      <div className={styles.nameWrap}>
        <input
          className={styles.nameInput}
          type="text"
          placeholder="Routine name, e.g. Push Pull Legs"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Routine name"
        />
      </div>

      <div className={styles.days}>
        {days.map((day, i) => (
          <DayCard
            key={day.id}
            day={day}
            index={i}
            onChangeName={(n) => changeDayName(day.id, n)}
            onAddExercise={() => setPickerDayId(day.id)}
            onChangeExercise={(exId, patch) => changeExercise(day.id, exId, patch)}
            onDeleteExercise={(exId) => deleteExercise(day.id, exId)}
            onDelete={() => deleteDay(day.id)}
          />
        ))}
      </div>

      <button type="button" className={styles.addDayBtn} onClick={addDay}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Add day
      </button>

      <div className={styles.footer}>
        <button
          type="button"
          className={styles.saveBtn}
          onClick={save}
          disabled={!canSave || saving}
        >
          {saving ? 'Saving…' : 'Save Routine'}
        </button>
        {!canSave && (
          <p className={styles.saveHint}>Add at least one exercise to save.</p>
        )}
      </div>

      {pickerDayId && (
        <ExercisePicker
          onSelect={(exerciseId, exerciseName) => {
            addExercise(pickerDayId, exerciseId, exerciseName);
            setPickerDayId(null);
          }}
          onDismiss={() => setPickerDayId(null)}
        />
      )}
    </main>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { ALL_EXERCISES, MUSCLE_BY_ID } from '@haltere/exercise-db';
import {
  loadCustomExercises,
  saveCustomExercises,
  generateId,
  type CustomExercise,
} from '@/lib/routines';
import styles from './ExercisePicker.module.css';

interface PickableExercise {
  id: string;
  name: string;
  primaryMuscle: string;
  isCustom: boolean;
}

function buildList(custom: CustomExercise[]): PickableExercise[] {
  const seed: PickableExercise[] = ALL_EXERCISES.map((ex) => {
    const primary = ex.muscles.find((m) => m.role === 'primary_mover');
    const muscle = primary ? (MUSCLE_BY_ID.get(primary.muscleId)?.label ?? primary.muscleId) : '';
    return { id: ex.id, name: ex.names.en ?? ex.id, primaryMuscle: muscle, isCustom: false };
  });
  const customs: PickableExercise[] = custom.map((ex) => ({
    id: ex.id,
    name: ex.name,
    primaryMuscle: ex.muscleGroup ?? 'Custom',
    isCustom: true,
  }));
  return [...seed, ...customs];
}

interface Props {
  onSelect: (exerciseId: string, name: string) => void;
  onDismiss: () => void;
}

export function ExercisePicker({ onSelect, onDismiss }: Props) {
  const [query, setQuery] = useState('');
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMuscle, setNewMuscle] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCustomExercises(loadCustomExercises());
    setTimeout(() => searchRef.current?.focus(), 80);
  }, []);

  // Close on backdrop tap
  const onBackdropClick = (e: React.MouseEvent) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onDismiss();
    }
  };

  const allExercises = buildList(customExercises);
  const filtered = query.trim()
    ? allExercises.filter(
        (e) =>
          e.name.toLowerCase().includes(query.toLowerCase()) ||
          e.primaryMuscle.toLowerCase().includes(query.toLowerCase()),
      )
    : allExercises;

  const addCustom = () => {
    const name = newName.trim();
    if (!name) return;
    const ex: CustomExercise = {
      id: generateId('custom'),
      name,
      muscleGroup: newMuscle.trim() || undefined,
    };
    const updated = [...customExercises, ex];
    saveCustomExercises(updated);
    setCustomExercises(updated);
    onSelect(ex.id, ex.name);
  };

  return (
    <div className={styles.backdrop} onClick={onBackdropClick} role="dialog" aria-modal="true" aria-label="Pick an exercise">
      <div className={styles.sheet} ref={sheetRef}>
        <div className={styles.handle} aria-hidden="true" />

        <div className={styles.searchWrap}>
          <svg className={styles.searchIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={searchRef}
            className={styles.search}
            type="search"
            placeholder="Search exercises or muscle…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search exercises"
          />
        </div>

        <ul className={styles.list}>
          {filtered.map((ex) => (
            <li key={ex.id}>
              <button
                type="button"
                className={styles.item}
                onClick={() => onSelect(ex.id, ex.name)}
              >
                <span className={styles.itemName}>{ex.name}</span>
                <span className={styles.itemMuscle}>{ex.primaryMuscle}</span>
              </button>
            </li>
          ))}

          {filtered.length === 0 && (
            <li className={styles.empty}>No matches for &ldquo;{query}&rdquo;</li>
          )}
        </ul>

        <div className={styles.customSection}>
          {!showCustomForm ? (
            <button
              type="button"
              className={styles.addCustomBtn}
              onClick={() => setShowCustomForm(true)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Add custom exercise
            </button>
          ) : (
            <div className={styles.customForm}>
              <p className={styles.customFormTitle}>New custom exercise</p>
              <input
                className={styles.customInput}
                type="text"
                placeholder="Exercise name (required)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustom()}
                autoFocus
              />
              <input
                className={styles.customInput}
                type="text"
                placeholder="Muscle group (optional)"
                value={newMuscle}
                onChange={(e) => setNewMuscle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addCustom()}
              />
              <div className={styles.customActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setShowCustomForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.saveCustomBtn}
                  onClick={addCustom}
                  disabled={!newName.trim()}
                >
                  Add &amp; insert
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

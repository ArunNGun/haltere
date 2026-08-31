'use client';

import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  loadRoutines,
  saveRoutines,
  loadActiveRoutineId,
  saveActiveRoutineId,
  DEFAULT_ROUTINES,
  type Routine,
  type RoutineDay,
} from '@/lib/routines';
import { RoutineImportExportSheet } from '@/components/RoutineImportExportSheet';
import styles from './routines.module.css';

function ExerciseList({ day, dayId, routineId }: { day: RoutineDay; dayId: string; routineId: string }) {
  return (
    <div className={styles.exercises}>
      <table className={styles.exTable}>
        <thead>
          <tr>
            <th scope="col">Exercise</th>
            <th scope="col" className="num">Sets</th>
            <th scope="col" className="num">Reps</th>
            <th scope="col" className="num">Last</th>
          </tr>
        </thead>
        <tbody>
          {day.exercises.map((ex) => (
            <tr key={ex.exerciseId}>
              <td>{ex.name}</td>
              <td className="num">{ex.sets}</td>
              <td className="num">{ex.repsMin}–{ex.repsMax}</td>
              <td className={`num ${styles.last}`}>—</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link
        href={`/session?day=${dayId}&routine=${routineId}`}
        className={styles.startBtn}
      >
        Start Workout
      </Link>
    </div>
  );
}

function DayAccordion({ day, routineId }: { day: RoutineDay; routineId: string }) {
  const [open, setOpen] = useState(false);
  const totalSets = day.exercises.reduce((a, e) => a + e.sets, 0);

  return (
    <div className={`${styles.day} ${open ? styles.dayOpen : ''}`}>
      <button
        type="button"
        className={styles.dayHeader}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div className={styles.dayInfo}>
          <span className={styles.dayName}>{day.name}</span>
          <span className={styles.daySummary}>
            <span className="num">{day.exercises.length}</span> exercises ·{' '}
            <span className="num">{totalSets}</span> sets
          </span>
        </div>
        <span className={`${styles.chevron} ${open ? styles.chevronUp : ''}`} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <polyline points="6 9 12 15 18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open && <ExerciseList day={day} dayId={day.id} routineId={routineId} />}
    </div>
  );
}

function RoutineCard({
  routine,
  activeRoutineId,
  editMode,
  selected,
  onToggle,
  onEnroll,
  onLeave,
}: {
  routine: Routine;
  activeRoutineId: string | null;
  editMode: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
  onEnroll: (id: string) => void;
  onLeave: () => void;
}) {
  const [open, setOpen] = useState(false);
  const isActive = routine.id === activeRoutineId;

  if (editMode) {
    return (
      <section
        className={`${styles.card} ${selected ? styles.cardSelected : styles.cardSelectable}`}
        onClick={() => onToggle(routine.id)}
        role="checkbox"
        aria-checked={selected}
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(routine.id); } }}
      >
        <div className={styles.selectRow}>
          <span className={`${styles.checkbox} ${selected ? styles.checkboxChecked : ''}`} aria-hidden="true">
            {selected && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <div className={styles.routineInfo}>
            <div className={styles.routineNameRow}>
              <h2 className={styles.routineName}>{routine.name}</h2>
              {isActive && <span className={styles.activeBadge}>Active</span>}
            </div>
            <p className={styles.routineDesc}>{routine.description}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`${styles.card} ${isActive ? styles.cardActive : ''}`}>
      <div className={styles.routineHeader}>
        <button
          type="button"
          className={styles.routineToggle}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          <div className={styles.routineInfo}>
            <div className={styles.routineNameRow}>
              <h2 className={styles.routineName}>{routine.name}</h2>
              {isActive && <span className={styles.activeBadge}>Active</span>}
            </div>
            <p className={styles.routineDesc}>{routine.description}</p>
          </div>
          <span className={`${styles.chevron} ${open ? styles.chevronUp : ''}`} aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <polyline points="6 9 12 15 18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>

        <div className={styles.enrollRow}>
          {isActive ? (
            <button type="button" className={styles.leaveBtn} onClick={onLeave}>
              Leave routine
            </button>
          ) : (
            <button type="button" className={styles.enrollBtn} onClick={() => onEnroll(routine.id)}>
              Enroll
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className={styles.days}>
          {routine.days.map((day) => (
            <DayAccordion key={day.id} day={day} routineId={routine.id} />
          ))}
        </div>
      )}
    </section>
  );
}

function downloadJSON(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RoutinesPage() {
  const [routines, setRoutines] = useState<Routine[]>(DEFAULT_ROUTINES);
  const [activeRoutineId, setActiveRoutineId] = useState<string | null>(null);
  const [showImportExport, setShowImportExport] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setRoutines(loadRoutines());
    setActiveRoutineId(loadActiveRoutineId());
  }, []);

  const handleEnroll = (id: string) => {
    saveActiveRoutineId(id);
    setActiveRoutineId(id);
  };

  const handleLeave = () => {
    saveActiveRoutineId(null);
    setActiveRoutineId(null);
  };

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function exitEditMode() {
    setEditMode(false);
    setSelected(new Set());
    setDeleteConfirm(false);
    if (deleteTimer.current) clearTimeout(deleteTimer.current);
  }

  function handleExportSelected() {
    const sel = routines.filter((r) => selected.has(r.id));
    downloadJSON({ version: '1.0.0', exportedAt: new Date().toISOString(), routines: sel }, `haltere-routines-${Date.now()}.json`);
  }

  function handleDeleteSelected() {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      deleteTimer.current = setTimeout(() => setDeleteConfirm(false), 3000);
      return;
    }
    const remaining = routines.filter((r) => !selected.has(r.id));
    saveRoutines(remaining);
    setRoutines(remaining);
    // If active routine was deleted, unenroll
    if (activeRoutineId && selected.has(activeRoutineId)) {
      saveActiveRoutineId(null);
      setActiveRoutineId(null);
    }
    exitEditMode();
  }

  const selectedCount = selected.size;

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headRow}>
          <div>
            <h1 className={styles.title}>Routines</h1>
            <p className={styles.subtitle}>Enroll in one to track your progress.</p>
          </div>
          <div className={styles.headerBtns}>
            {!editMode && (
              <button
                type="button"
                className={styles.editBtn}
                onClick={() => setEditMode(true)}
                aria-label="Select routines to export or delete"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {!editMode && (
              <button
                type="button"
                className={styles.ioBtn}
                onClick={() => setShowImportExport(true)}
                aria-label="Import or export routines"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="17 8 12 3 7 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="7 10 12 15 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            )}
            {editMode && (
              <button type="button" className={styles.cancelBtn} onClick={exitEditMode}>
                Cancel
              </button>
            )}
          </div>
        </div>
        {editMode && (
          <p className={styles.selectHint}>
            {selectedCount === 0 ? 'Tap routines to select' : `${selectedCount} selected`}
          </p>
        )}
      </header>

      <div className={styles.list}>
        {routines.map((r) => (
          <RoutineCard
            key={r.id}
            routine={r}
            activeRoutineId={activeRoutineId}
            editMode={editMode}
            selected={selected.has(r.id)}
            onToggle={toggleSelect}
            onEnroll={handleEnroll}
            onLeave={handleLeave}
          />
        ))}
      </div>

      {!editMode && (
        <div className={styles.createWrap}>
          <Link href="/routines/create" className={styles.createBtn}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <line x1="5" y1="12" x2="19" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Create routine
          </Link>
        </div>
      )}

      {/* Multi-select action bar */}
      {editMode && selectedCount > 0 && (
        <div className={styles.actionBar} role="toolbar" aria-label="Selected routine actions">
          <button type="button" className={styles.actionBtn} onClick={handleExportSelected}>
            Export JSON
          </button>
          <button
            type="button"
            className={`${styles.actionBtn} ${deleteConfirm ? styles.actionBtnConfirm : styles.actionBtnDanger}`}
            onClick={handleDeleteSelected}
          >
            {deleteConfirm ? 'Confirm delete?' : 'Delete'}
          </button>
        </div>
      )}

      {showImportExport && (
        <RoutineImportExportSheet
          onDismiss={() => setShowImportExport(false)}
          onImported={(updated) => {
            setRoutines(updated);
            setShowImportExport(false);
          }}
        />
      )}
    </main>
  );
}

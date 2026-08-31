'use client';

import { useMemo, useState } from 'react';
import { SetRow, type SetRowData, type SetType } from './SetRow';
import { formatLoad, formatPP } from '@/lib/format';
import styles from './ExerciseBlock.module.css';

const TYPE_CYCLE: SetType[] = ['normal', 'warmup', 'failure', 'drop'];

export interface ExerciseBlockData {
  exerciseId: string;
  name: string;
  targetSets: number;
  targetReps: [number, number];
  targetRir: number;
  restSeconds: number;
  rows: SetRowData[];
  /** Human-readable reason from the progression engine, shown under the exercise name. */
  progressionNote?: string | null;
}

interface Props {
  block: ExerciseBlockData;
  units: 'kg' | 'lb';
  showRir: boolean;
  onChange: (next: ExerciseBlockData) => void;
  onRestStart: (seconds: number) => void;
}

export function ExerciseBlock({ block, units, showRir, onChange, onRestStart }: Props) {
  const [note, setNote] = useState('');

  /**
   * The live delta.
   *
   * The single most-requested missing feature in the market leader, and it is a competitor's
   * feature: "It shows overall volume increase/decrease percentage as compared to the last time
   * you did this exercise... it updates with every set you complete so you can project whether
   * your next set should go up in reps or weight." One user: "This is the ONLY thing keeping me
   * at Strong."
   *
   * We show it, and go one better by also showing the engine's own prediction for the next set.
   */
  const delta = useMemo(() => {
    const done = block.rows.filter((r) => r.done && r.setType !== 'warmup');
    const current = done.reduce((a, r) => a + (r.loadKg ?? 0) * (r.reps ?? 0), 0);
    const previous = done.reduce(
      (a, r) => a + (r.previous?.loadKg ?? 0) * (r.previous?.reps ?? 0),
      0,
    );
    if (previous === 0 || done.length === 0) return null;
    return ((current - previous) / previous) * 100;
  }, [block.rows]);

  const update = (id: string, patch: Partial<SetRowData>) => {
    onChange({ ...block, rows: block.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  };

  const complete = (id: string) => {
    const row = block.rows.find((r) => r.id === id);
    if (!row) return;
    const nowDone = !row.done;
    // Auto-fill from suggestion when the suggestion has a known load (subsequent visits).
    // First-visit suggestions have loadKg === null, so we never auto-fill on first visit —
    // the user must type their weight. This prevents saving sets with loadKg: null.
    const patch: Partial<SetRowData> = { done: nowDone };
    if (nowDone && row.suggestion && row.suggestion.loadKg !== null) {
      if (row.loadKg === null) patch.loadKg = row.suggestion.loadKg;
      if (row.reps === null) patch.reps = row.suggestion.reps;
      if (row.rir === null) patch.rir = row.suggestion.rir;
    }
    update(id, patch);
    if (nowDone && row.setType !== 'warmup') onRestStart(block.restSeconds);
  };

  const cycleType = (id: string) => {
    const row = block.rows.find((r) => r.id === id);
    if (!row) return;
    const next = TYPE_CYCLE[(TYPE_CYCLE.indexOf(row.setType) + 1) % TYPE_CYCLE.length]!;
    update(id, { setType: next });
  };

  const addSet = () => {
    const last = block.rows[block.rows.length - 1];
    onChange({
      ...block,
      rows: [
        ...block.rows,
        {
          id: `${block.exerciseId}-${block.rows.length}-${Date.now()}`,
          idx: block.rows.length,
          setType: 'normal',
          // Autofill from the previous set. You edit deltas, not blank fields.
          loadKg: last?.loadKg ?? null,
          reps: last?.reps ?? null,
          rir: null,
          done: false,
          previous: last?.previous ?? null,
          // Carry the same suggestion forward so new rows also show guidance.
          suggestion: last?.suggestion ?? null,
        },
      ],
    });
  };

  const removeSet = (id: string) => {
    onChange({
      ...block,
      rows: block.rows.filter((r) => r.id !== id).map((r, i) => ({ ...r, idx: i })),
    });
  };

  const completed = block.rows.filter((r) => r.done && r.setType !== 'warmup').length;

  return (
    <section className={styles.block} aria-labelledby={`ex-${block.exerciseId}`}>
      <header className={styles.header}>
        <h2 id={`ex-${block.exerciseId}`} className={styles.name}>
          {block.name}
        </h2>
        <p className={styles.target}>
          <span className="num">
            {completed}/{block.targetSets}
          </span>{' '}
          sets ·{' '}
          <span className="num">
            {block.targetReps[0]}–{block.targetReps[1]}
          </span>{' '}
          reps · <span className="num">{block.targetRir}</span> RIR
        </p>
        {block.progressionNote && (
          <p className={styles.progressionNote} aria-live="polite">
            {block.progressionNote}
          </p>
        )}
        {delta !== null && (
          <p
            className={styles.delta}
            data-direction={delta >= 0 ? 'up' : 'down'}
            aria-live="polite"
          >
            <span aria-hidden="true">{delta >= 0 ? '▲' : '▼'}</span>{' '}
            <span className="num">{formatPP(Math.abs(delta))}%</span> volume vs last time
          </p>
        )}
      </header>

      <div className={styles.tableHead} aria-hidden="true">
        <span>Set</span>
        <span>Previous</span>
        <span>{units === 'kg' ? 'KG' : 'LB'}</span>
        <span>Reps</span>
        {showRir && <span>RIR</span>}
        <span />
        <span />
      </div>

      <div role="group" aria-label={`Sets for ${block.name}`}>
        {block.rows.map((row) => (
          <SetRow
            key={row.id}
            row={row}
            units={units}
            showRir={showRir}
            onChange={(patch) => update(row.id, patch)}
            onComplete={() => complete(row.id)}
            onCycleType={() => cycleType(row.id)}
            onDelete={() => removeSet(row.id)}
          />
        ))}
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.addSet} onClick={addSet}>
          Add Set
        </button>
        <input
          className={styles.note}
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note for today…"
          aria-label={`Session note for ${block.name}`}
          autoComplete="off"
        />
      </div>
    </section>
  );
}

'use client';

import { useCallback, useRef } from 'react';
import { formatPrevious } from '@/lib/format';
import styles from './SetRow.module.css';

export type SetType = 'warmup' | 'normal' | 'failure' | 'drop';

export interface SetRowData {
  id: string;
  idx: number;
  setType: SetType;
  loadKg: number | null;
  reps: number | null;
  rir: number | null;
  done: boolean;
  previous?: { loadKg: number; reps: number; rir: number | null } | null;
  /**
   * Engine-computed suggestion for this set.
   * First visit: derived from routine targets (loadKg may be null — weight unknown).
   * Subsequent visits: computed by progress() from the prescriber based on last performance.
   * Tapping ✓ when fields are empty fills all non-null suggestion values automatically.
   */
  suggestion?: { loadKg: number | null; reps: number; rir: number } | null;
}

const TYPE_LABEL: Record<SetType, string> = {
  warmup: 'W',
  normal: '',
  failure: 'F',
  drop: 'D',
};

const TYPE_NAME: Record<SetType, string> = {
  warmup: 'Warm-up set',
  normal: 'Working set',
  failure: 'Set to failure',
  drop: 'Drop set',
};

interface Props {
  row: SetRowData;
  units: 'kg' | 'lb';
  showRir: boolean;
  onChange: (patch: Partial<SetRowData>) => void;
  onComplete: () => void;
  onCycleType: () => void;
  onDelete: () => void;
}

/**
 * One row of the set table.
 *
 * Specification decisions, each of which is a documented competitor failure:
 *
 *   - The set-number cell is a CONTROL, not a label. Tap it to cycle warm-up / normal / failure /
 *     drop. Types are per-set and mixable within one exercise.
 *   - Numeric keypad with proper field advance. "input weight, hit next, input reps, hit next,
 *     hit next to complete" is the single most precisely-named missing feature in this market.
 *   - Local state is SYNCHRONOUS. Nothing in a keystroke's path awaits the database, because a
 *     competitor's most-cited bug is dropped keystrokes while typing fast between sets.
 *   - RIR is a free first-class column. One competitor charges $80/yr for it and another declined
 *     to build it outright.
 *   - Values render at 19px minimum with tabular numerals, because this is read at arm's length.
 */
export function SetRow({ row, units, showRir, onChange, onComplete, onCycleType, onDelete }: Props) {
  const loadRef = useRef<HTMLInputElement>(null);
  const repsRef = useRef<HTMLInputElement>(null);
  const rirRef = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLButtonElement>(null);

  /** Enter advances: load -> reps -> rir -> complete. */
  const advance = useCallback(
    (from: 'load' | 'reps' | 'rir') => {
      if (from === 'load') repsRef.current?.focus();
      else if (from === 'reps') (showRir ? rirRef.current : doneRef.current)?.focus();
      else doneRef.current?.focus();
    },
    [showRir],
  );

  const onKeyDown = (from: 'load' | 'reps' | 'rir') => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      advance(from);
    }
  };

  const num = (v: string): number | null => {
    if (v.trim() === '') return null;
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };

  const label = TYPE_LABEL[row.setType] || String(row.idx + 1);

  // Suggestion takes placeholder priority over previous for empty fields.
  // When suggestion.loadKg is null (first visit — weight unknown), fall back to previous or the
  // units label so the user knows they need to enter something rather than seeing a misleading "0".
  const loadPlaceholder =
    row.suggestion?.loadKg != null ? String(row.suggestion.loadKg) :
    row.previous?.loadKg != null ? String(row.previous.loadKg) : units;
  const repsPlaceholder =
    row.suggestion?.reps != null ? String(row.suggestion.reps) :
    row.previous?.reps != null ? String(row.previous.reps) : '–';
  const rirPlaceholder =
    row.suggestion?.rir != null ? String(row.suggestion.rir) : '–';

  // ✓ button glows ONLY when tapping it will produce a complete, saveable set.
  // Requires a known load (suggestion.loadKg !== null) — first-visit suggestions have no load.
  const suggestionReady =
    !row.done &&
    !!row.suggestion &&
    row.suggestion.loadKg !== null &&
    row.loadKg === null &&
    row.reps === null;

  return (
    <div className={`${styles.row} ${row.done ? styles.done : ''}`} data-set-type={row.setType}>
      <button
        type="button"
        className={styles.typeCell}
        onClick={onCycleType}
        aria-label={`${TYPE_NAME[row.setType]}, set ${row.idx + 1}. Change set type.`}
      >
        <span className="num">{label}</span>
      </button>

      <div className={styles.previous} aria-live="off">
        {row.previous ? (
          <span className="num">
            {formatPrevious(row.previous.loadKg, row.previous.reps, row.previous.rir, units)}
          </span>
        ) : (
          <span className={styles.muted}>—</span>
        )}
      </div>

      <input
        ref={loadRef}
        className={`${styles.field} num`}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        aria-label={`Weight in ${units}, set ${row.idx + 1}`}
        placeholder={loadPlaceholder}
        value={row.loadKg ?? ''}
        onChange={(e) => onChange({ loadKg: num(e.target.value) })}
        onKeyDown={onKeyDown('load')}
      />

      <input
        ref={repsRef}
        className={`${styles.field} num`}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        aria-label={`Reps, set ${row.idx + 1}`}
        placeholder={repsPlaceholder}
        value={row.reps ?? ''}
        onChange={(e) => onChange({ reps: num(e.target.value) })}
        onKeyDown={onKeyDown('reps')}
      />

      {showRir && (
        <input
          ref={rirRef}
          className={`${styles.field} ${styles.rir} num`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-label={`Reps in reserve, set ${row.idx + 1}. Optional.`}
          placeholder={rirPlaceholder}
          data-rir={row.rir ?? ''}
          value={row.rir ?? ''}
          onChange={(e) => onChange({ rir: num(e.target.value) })}
          onKeyDown={onKeyDown('rir')}
        />
      )}

      <button
        ref={doneRef}
        type="button"
        className={`${styles.check} ${suggestionReady ? styles.checkSuggested : ''}`}
        aria-pressed={row.done}
        aria-label={suggestionReady ? `Accept suggestion and complete set ${row.idx + 1}` : `Complete set ${row.idx + 1}`}
        onClick={onComplete}
      >
        <span aria-hidden="true">✓</span>
      </button>

      <button type="button" className={styles.delete} onClick={onDelete} aria-label={`Delete set ${row.idx + 1}`}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

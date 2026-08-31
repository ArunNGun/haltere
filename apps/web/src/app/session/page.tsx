'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  RirCalibrator,
  METRIC_GYM,
  IMPERIAL_GYM,
  inSessionDecision,
  newPersonalCurve,
  progress,
  repsAtLoad,
} from '@haltere/engine';
import { ALL_BY_ID } from '@haltere/exercise-db';
import { ExerciseBlock, type ExerciseBlockData } from '@/components/ExerciseBlock';
import { RestTimer } from '@/components/RestTimer';
import { openStore } from '@/db/sqliteStore';
import {
  loadRoutines,
  findDay,
  findRoutineByDayId,
  advanceDayIndex,
  loadUserProfile,
  type RoutineDay,
} from '@/lib/routines';
import type { HaltereStore, StoredSet } from '@/db/store';
import { formatMinutes } from '@/lib/format';
import styles from './session.module.css';

function blocksFromDay(day: RoutineDay): ExerciseBlockData[] {
  return day.exercises.map((ex, i) => {
    const record = ALL_BY_ID.get(ex.exerciseId);
    const rest = record?.cost.restSecondsDefault ?? 90;
    return {
      exerciseId: ex.exerciseId,
      name: ex.name,
      targetSets: ex.sets,
      targetReps: [ex.repsMin, ex.repsMax] as [number, number],
      targetRir: ex.targetRir,
      restSeconds: rest,
      rows: Array.from({ length: ex.sets }, (_, j) => ({
        id: `${ex.exerciseId}-${j}`,
        idx: j,
        setType: 'normal' as const,
        loadKg: null,
        reps: null,
        rir: null,
        done: false,
        previous: null,
      })),
    };
  });
}

function SessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dayId = searchParams.get('day');
  const routineId = searchParams.get('routine');
  // Non-empty resume param means we're continuing a previously ended session.
  const resumeId = searchParams.get('resume') || null;

  const routines = useMemo(() => loadRoutines(), []);

  const resolvedDay = useMemo(() => {
    if (!dayId) return null;
    return findDay(routines, dayId);
  }, [dayId, routines]);

  const resolvedRoutine = useMemo(() => {
    if (!dayId) return null;
    return findRoutineByDayId(routines, dayId);
  }, [dayId, routines]);

  const [blocks, setBlocks] = useState<ExerciseBlockData[]>(() =>
    resolvedDay ? blocksFromDay(resolvedDay) : [],
  );
  const [rest, setRest] = useState<number | null>(null);
  const [store, setStore] = useState<HaltereStore | null>(null);
  const [storeWarning, setStoreWarning] = useState<string | null>(null);
  const [showRir] = useState(true);
  const [units] = useState<'kg' | 'lb'>(() => loadUserProfile().units);
  const [ending, setEnding] = useState(false);

  // Session ID and start time — stable for the lifetime of this component.
  // In resume mode, reuse the existing session ID so sets are upserted into the same session.
  const sessionId = useRef<string>(resumeId ?? crypto.randomUUID());
  const sessionStartedAt = useRef(Date.now());
  // Tracks which set IDs already exist in the store (resume mode only — for updateSet vs addSet).
  const existingSetIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (resolvedDay && blocks.length === 0) {
      setBlocks(blocksFromDay(resolvedDay));
    }
  }, [resolvedDay, blocks.length]);

  useEffect(() => {
    let cancelled = false;
    void openStore().then(async (s) => {
      if (cancelled) return;
      setStore(s);
      if (s.kind === 'memory') {
        setStoreWarning(
          'Storage unavailable — workout will not be saved. Private browsing has no persistent storage.',
        );
      }

      if (resumeId) {
        // Resume mode: load the existing session's sets and pre-populate blocks as done rows.
        const existingSets = await s.setsForSession(resumeId);
        existingSetIds.current = new Set(existingSets.map((es) => es.id));

        if (existingSets.length > 0 && resolvedDay) {
          const byExercise = new Map<string, StoredSet[]>();
          for (const es of existingSets) {
            const list = byExercise.get(es.exerciseId) ?? [];
            list.push(es);
            byExercise.set(es.exerciseId, list);
          }

          setBlocks((current) =>
            current.map((block) => {
              const existing = (byExercise.get(block.exerciseId) ?? []).sort((a, b) => a.idx - b.idx);
              const doneRows = existing.map((es) => ({
                id: `${resumeId}-${block.exerciseId}-${es.idx}`,
                idx: es.idx,
                setType: es.setType,
                loadKg: es.loadKg,
                reps: es.reps,
                rir: es.rir,
                done: true,
                previous: null,
                suggestion: null,
              }));
              // Pad with blank rows so there's always at least targetSets rows available.
              const blankCount = Math.max(0, block.targetSets - existing.length);
              const blankRows = Array.from({ length: blankCount }, (_, i) => ({
                id: `${resumeId}-${block.exerciseId}-${existing.length + i}`,
                idx: existing.length + i,
                setType: 'normal' as const,
                loadKg: null,
                reps: null,
                rir: null,
                done: false,
                previous: null,
                suggestion: null,
              }));
              return { ...block, rows: [...doneRows, ...blankRows] };
            }),
          );
        }
      } else {
        // New session: create the record and load previous performance + suggestions.
        await s.startSession({
          id: sessionId.current,
          startedAt: sessionStartedAt.current,
          budgetMin: Math.round(minutesBudget),
          label: resolvedDay?.name ?? 'Workout',
        });
      }

      // Load previous performance and compute progression suggestions for each exercise.
      if (resolvedDay) {
        type PrevSets = { loadKg: number; reps: number; rir: number | null }[];
        type SuggData = { suggestion: { loadKg: number | null; reps: number; rir: number } | null; progressionNote: string | null };

        const prevMap = new Map<string, PrevSets>();
        const suggMap = new Map<string, SuggData>();
        const gym = units === 'kg' ? METRIC_GYM : IMPERIAL_GYM;

        await Promise.all(
          resolvedDay.exercises.map(async (ex) => {
            const prev = await s.lastPerformance(ex.exerciseId);
            if (prev.length > 0) {
              prevMap.set(ex.exerciseId, prev.map((p) => ({ loadKg: p.loadKg, reps: p.reps, rir: p.rir })));

              // Compute a progression suggestion from the last session's working sets.
              const workSets = prev.filter((p) => p.setType !== 'warmup');
              const rep = workSets[workSets.length - 1] ?? prev[prev.length - 1];
              const record = ALL_BY_ID.get(ex.exerciseId);
              try {
                if (!rep) throw new Error('no sets');
                const step = progress({
                  policy: 'double',
                  currentLoad: rep.loadKg,
                  currentReps: rep.reps,
                  targetRir: ex.targetRir,
                  repRange: [ex.repsMin, ex.repsMax],
                  gym,
                  equipment: record?.equipment ?? 'barbell',
                  hitTopOfRange: rep.reps >= ex.repsMax,
                });
                suggMap.set(ex.exerciseId, {
                  suggestion: { loadKg: step.load, reps: step.reps, rir: step.targetRir },
                  progressionNote: step.reason,
                });
              } catch {
                suggMap.set(ex.exerciseId, { suggestion: null, progressionNote: null });
              }
            } else {
              // First visit: show routine targets as guidance (load unknown).
              suggMap.set(ex.exerciseId, {
                suggestion: { loadKg: null, reps: ex.repsMax, rir: ex.targetRir },
                progressionNote: null,
              });
            }
          }),
        );

        // Apply previous performance and suggestions in a single state update.
        setBlocks((current) =>
          current.map((block) => {
            const prevSets = prevMap.get(block.exerciseId);
            const sugg = suggMap.get(block.exerciseId);
            return {
              ...block,
              progressionNote: sugg?.progressionNote ?? null,
              rows: block.rows.map((row, i) => ({
                ...row,
                previous: prevSets?.[i] ?? null,
                suggestion: sugg?.suggestion ?? null,
              })),
            };
          }),
        );
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalSets = useMemo(
    () => blocks.reduce((a, b) => a + b.rows.filter((r) => r.setType !== 'warmup').length, 0),
    [blocks],
  );
  const doneSets = useMemo(
    () => blocks.reduce((a, b) => a + b.rows.filter((r) => r.done && r.setType !== 'warmup').length, 0),
    [blocks],
  );

  const guidance = useMemo(() => {
    const curve = newPersonalCurve(100);
    const calibrator = new RirCalibrator();
    for (const block of blocks) {
      const done = block.rows.filter((r) => r.done && r.loadKg && r.reps && r.setType === 'normal');
      if (done.length < 2) continue;
      const shortfalls = done.map((r) => {
        const predicted = repsAtLoad(curve, r.loadKg!) - calibrator.correct(block.targetRir, block.exerciseId);
        return predicted - r.reps!;
      });
      const decision = inSessionDecision(shortfalls, 2.0);
      if (decision.action !== 'hold') return { block: block.name, ...decision };
    }
    return null;
  }, [blocks]);

  const updateBlock = useCallback((next: ExerciseBlockData) => {
    setBlocks((prev) => prev.map((b) => (b.exerciseId === next.exerciseId ? next : b)));
  }, []);

  const sessionLabel = resolvedDay ? resolvedDay.name : 'Session';
  const minutesBudget = resolvedDay
    ? resolvedDay.exercises.reduce((a, ex) => {
        const rec = ALL_BY_ID.get(ex.exerciseId);
        const work = rec?.cost.workSecondsPerSet ?? 40;
        const rest2 = rec?.cost.restSecondsDefault ?? 90;
        return a + ex.sets * (work + rest2);
      }, 0) / 60
    : 60;

  async function handleEndWorkout() {
    if (!store || ending) return;
    setEnding(true);

    try {
      // Save all completed sets
      const now = Date.now();
      const setsToSave: StoredSet[] = [];

      for (const block of blocks) {
        for (const row of block.rows) {
          if (!row.done || row.loadKg === null || row.reps === null) continue;
          setsToSave.push({
            id: `${sessionId.current}-${block.exerciseId}-${row.idx}`,
            sessionId: sessionId.current,
            exerciseId: block.exerciseId,
            idx: row.idx,
            loadKg: row.loadKg,
            reps: row.reps,
            rir: row.rir,
            setType: row.setType,
            performedAt: now - (setsToSave.length * 120_000), // rough timing
            note: null,
          });
        }
      }

      // In resume mode, upsert: update existing sets, add new ones.
      await Promise.all(
        setsToSave.map((s) =>
          existingSetIds.current.has(s.id)
            ? store.updateSet(s.id, { loadKg: s.loadKg, reps: s.reps, rir: s.rir, setType: s.setType })
            : store.addSet(s),
        ),
      );
      await store.endSession(sessionId.current, now);

      // Save resume context so the Edit button appears on the today screen for this day.
      if (dayId) {
        try {
          localStorage.setItem(
            `haltere:resume:${dayId}`,
            JSON.stringify({ sessionId: sessionId.current, routineId: routineId ?? '' }),
          );
        } catch {}
      }

      // Advance the routine day counter (only on a fresh session, not a resume).
      if (!resumeId) {
        const routine = resolvedRoutine ?? (routineId ? loadRoutines().find((r) => r.id === routineId) : null);
        if (routine) {
          advanceDayIndex(routine.id, routine.days.length);
        }
      }
    } catch {
      // Don't block navigation on a storage error
    }

    router.push('/');
  }

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <Link href="/" className={styles.back}>
          ← Today
        </Link>
        <div className={styles.headRight}>
          <h1 className={styles.title}>{sessionLabel}</h1>
          <p className={styles.meta} aria-live="polite">
            <span className="num">{doneSets}</span>/<span className="num">{totalSets}</span> sets ·{' '}
            ~{formatMinutes(minutesBudget)}
            {store && store.kind !== 'sqlite' && (
              <span className={styles.storeKind}>
                {store.kind === 'local' ? ' · saved locally' : ' · not saved'}
              </span>
            )}
          </p>
        </div>
      </header>

      {storeWarning && (
        <p className={styles.warning} role="status">
          {storeWarning}
        </p>
      )}

      {guidance && (
        <p className={styles.guidance} role="status" aria-live="polite">
          <strong>{guidance.block}.</strong> {guidance.summary}
        </p>
      )}

      {blocks.map((block) => (
        <ExerciseBlock
          key={block.exerciseId}
          block={block}
          units={units}
          showRir={showRir}
          onChange={updateBlock}
          onRestStart={setRest}
        />
      ))}

      {blocks.length === 0 && (
        <div className={styles.empty}>
          <p>No workout loaded.</p>
          <Link href="/routines" className={styles.emptyLink}>
            Pick a routine →
          </Link>
        </div>
      )}

      {rest !== null && <RestTimer seconds={rest} onDismiss={() => setRest(null)} />}

      {/* End Workout — fixed at the bottom; shifts up when rest timer is visible */}
      {blocks.length > 0 && (
        <div
          className={styles.endBar}
          style={rest !== null ? { bottom: `calc(var(--nav-height) + var(--timer-height) + env(safe-area-inset-bottom))` } : undefined}
        >
          <button
            type="button"
            className={styles.endBtn}
            onClick={() => void handleEndWorkout()}
            disabled={ending}
            aria-label={`End workout — ${doneSets} of ${totalSets} sets done`}
          >
            {ending ? 'Saving…' : 'End Workout'}
          </button>
        </div>
      )}
    </main>
  );
}

export default function SessionPage() {
  return (
    <Suspense fallback={null}>
      <SessionContent />
    </Suspense>
  );
}

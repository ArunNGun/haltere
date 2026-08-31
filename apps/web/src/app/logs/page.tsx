'use client';

import { useEffect, useRef, useState } from 'react';
import { ALL_BY_ID } from '@haltere/exercise-db';
import { openStore } from '@/db/sqliteStore';
import { SCHEMA_VERSION } from '@/db/store';
import type { StoredSession, StoredSet } from '@/db/store';
import { ImportExportSheet } from '@/components/ImportExportSheet';
import styles from './logs.module.css';

interface SessionWithSets {
  session: StoredSession;
  sets: StoredSet[];
}

interface DraftSet {
  id: string;
  loadKg: string;
  reps: string;
  rir: string;
}

function relativeDate(ts: number): string {
  const now = Date.now();
  const diffDays = Math.floor((now - ts) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(ts));
}

function formatLoad(kg: number): string {
  return kg % 1 === 0 ? String(kg) : kg.toFixed(1);
}

function groupByExercise(sets: StoredSet[]): Map<string, StoredSet[]> {
  const map = new Map<string, StoredSet[]>();
  for (const set of sets) {
    const list = map.get(set.exerciseId) ?? [];
    list.push(set);
    map.set(set.exerciseId, list);
  }
  return map;
}

function setsToCSV(sessions: SessionWithSets[]): string {
  const rows = ['Date,Session,Exercise,Set,Load (kg),Reps,RIR'];
  for (const { session, sets } of sessions) {
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'short' }).format(new Date(session.startedAt));
    const grouped = groupByExercise(sets);
    for (const [exId, exSets] of grouped) {
      const name = ALL_BY_ID.get(exId)?.names.en ?? exId;
      const workOnly = exSets.filter((s) => s.setType !== 'warmup');
      workOnly.forEach((s, i) => {
        rows.push(`"${date}","${session.label}","${name}",${i + 1},${s.loadKg},${s.reps},${s.rir ?? ''}`);
      });
    }
  }
  return rows.join('\n');
}

function downloadText(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function SessionCard({
  sw,
  editMode,
  selected,
  onToggle,
  onRefresh,
}: {
  sw: SessionWithSets;
  editMode: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
  onRefresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [editingSets, setEditingSets] = useState(false);
  const [draftSets, setDraftSets] = useState<DraftSet[]>([]);
  const [saving, setSaving] = useState(false);
  const { session, sets } = sw;

  // Reset edit state when the card collapses so stale drafts don't persist.
  useEffect(() => {
    if (!open) {
      setEditingSets(false);
      setDraftSets([]);
    }
  }, [open]);

  const parseLoad = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : null; };
  const parseReps = (v: string) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
  const parseRir  = (v: string) => { if (v.trim() === '') return null; const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };

  const updateDraft = (id: string, field: keyof DraftSet, value: string) => {
    setDraftSets((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
  };

  function enterEditMode() {
    setDraftSets(
      sets.map((s) => ({
        id: s.id,
        loadKg: String(s.loadKg),
        reps: String(s.reps),
        rir: s.rir !== null ? String(s.rir) : '',
      })),
    );
    setEditingSets(true);
  }

  function cancelEdit() {
    setEditingSets(false);
    setDraftSets([]);
  }

  async function saveEdits() {
    setSaving(true);
    try {
      const store = await openStore();
      const updates: Promise<void>[] = [];
      for (const d of draftSets) {
        const orig = sets.find((s) => s.id === d.id);
        if (!orig) continue;
        const newLoad = parseLoad(d.loadKg);
        const newReps = parseReps(d.reps);
        const newRir  = parseRir(d.rir);
        if (newLoad === null || newReps === null) continue;
        if (newLoad === orig.loadKg && newReps === orig.reps && newRir === orig.rir) continue;
        updates.push(store.updateSet(d.id, { loadKg: newLoad, reps: newReps, rir: newRir }));
      }
      await Promise.all(updates);
      setEditingSets(false);
      setDraftSets([]);
      onRefresh();
    } catch { /* storage errors don't block the UI */ }
    setSaving(false);
  }

  const workSets = sets.filter((s) => s.setType !== 'warmup');
  const exercises = groupByExercise(sets);
  const totalVol = workSets.reduce((a, s) => a + s.loadKg * s.reps, 0);

  const dateStr = relativeDate(session.startedAt);
  const timeStr = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(session.startedAt),
  );

  if (editMode) {
    return (
      <article
        className={`${styles.card} ${selected ? styles.cardSelected : styles.cardSelectable}`}
        onClick={() => onToggle(session.id)}
        role="checkbox"
        aria-checked={selected}
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(session.id); } }}
      >
        <div className={styles.selectRow}>
          <span className={`${styles.checkbox} ${selected ? styles.checkboxChecked : ''}`} aria-hidden="true">
            {selected && (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          <div className={styles.cardMeta}>
            <div className={styles.cardTop}>
              <span className={styles.cardDate}>{dateStr}</span>
              <span className={styles.cardTime}>{timeStr}</span>
            </div>
            <span className={styles.cardLabel}>{session.label}</span>
            <div className={styles.cardStats}>
              <span><span className="num">{workSets.length}</span> sets</span>
              <span>·</span>
              <span><span className="num">{exercises.size}</span> exercises</span>
              {totalVol > 0 && (
                <>
                  <span>·</span>
                  <span><span className="num">{new Intl.NumberFormat().format(Math.round(totalVol))}</span> kg</span>
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className={styles.card}>
      <button
        type="button"
        className={styles.cardHeader}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div className={styles.cardMeta}>
          <div className={styles.cardTop}>
            <span className={styles.cardDate}>{dateStr}</span>
            <span className={styles.cardTime}>{timeStr}</span>
          </div>
          <span className={styles.cardLabel}>{session.label}</span>
          <div className={styles.cardStats}>
            <span><span className="num">{workSets.length}</span> sets</span>
            <span>·</span>
            <span><span className="num">{exercises.size}</span> exercises</span>
            {totalVol > 0 && (
              <>
                <span>·</span>
                <span><span className="num">{new Intl.NumberFormat().format(Math.round(totalVol))}</span> kg</span>
              </>
            )}
          </div>
        </div>
        <span className={`${styles.chevron} ${open ? styles.chevronUp : ''}`} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <polyline points="6 9 12 15 18 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>

      {open && (
        <div className={styles.exerciseList}>
          {[...exercises.entries()].map(([exId, exSets]) => {
            const name = ALL_BY_ID.get(exId)?.names.en ?? exId;
            const workOnly = exSets.filter((s) => s.setType !== 'warmup');
            return (
              <div key={exId} className={styles.exRow}>
                <span className={styles.exName}>{name}</span>

                {editingSets ? (
                  <div className={styles.exEditGrid}>
                    <span className={styles.editColLabel}>kg</span>
                    <span className={styles.editColLabel}>reps</span>
                    <span className={styles.editColLabel}>rir</span>
                    {workOnly.flatMap((s, si) => {
                      const draft = draftSets.find((d) => d.id === s.id);
                      if (!draft) return [];
                      return [
                        <input
                          key={`${s.id}-load`}
                          className={`${styles.editField} num`}
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          value={draft.loadKg}
                          onChange={(e) => updateDraft(s.id, 'loadKg', e.target.value)}
                          aria-label={`Load for set ${si + 1} of ${name}`}
                        />,
                        <input
                          key={`${s.id}-reps`}
                          className={`${styles.editField} num`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={draft.reps}
                          onChange={(e) => updateDraft(s.id, 'reps', e.target.value)}
                          aria-label={`Reps for set ${si + 1} of ${name}`}
                        />,
                        <input
                          key={`${s.id}-rir`}
                          className={`${styles.editField} num`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={draft.rir}
                          onChange={(e) => updateDraft(s.id, 'rir', e.target.value)}
                          placeholder="–"
                          aria-label={`RIR for set ${si + 1} of ${name}`}
                        />,
                      ];
                    })}
                  </div>
                ) : (
                  <div className={styles.setList}>
                    {workOnly.map((s) => (
                      <span key={s.id} className={styles.setChip}>
                        <span className="num">{formatLoad(s.loadKg)}</span>
                        {' '}kg{' '}
                        <span className="num">{s.reps}</span>r
                        {s.rir !== null && <span className={styles.rir}> @{s.rir}</span>}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Footer: Edit sets / Save / Cancel */}
          {editingSets ? (
            <div className={styles.editActions}>
              <button
                type="button"
                className={styles.cancelEditBtn}
                onClick={cancelEdit}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.saveEditBtn}
                onClick={() => void saveEdits()}
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          ) : (
            <div className={styles.editSetsRow}>
              <button type="button" className={styles.editSetsBtn} onClick={enterEditMode}>
                Edit sets
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function LogsPage() {
  const [sessions, setSessions] = useState<SessionWithSets[]>([]);
  const [loading, setLoading] = useState(true);
  const [showIo, setShowIo] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const deleteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function loadData() {
    void openStore().then(async (store) => {
      const payload = await store.exportAll();
      const setsBySession = new Map<string, StoredSet[]>();
      for (const set of payload.sets) {
        const list = setsBySession.get(set.sessionId) ?? [];
        list.push(set);
        setsBySession.set(set.sessionId, list);
      }
      const finished = payload.sessions
        .filter((s) => s.endedAt !== null && (setsBySession.get(s.id)?.length ?? 0) > 0)
        .sort((a, b) => b.startedAt - a.startedAt)
        .map((s) => ({ session: s, sets: setsBySession.get(s.id) ?? [] }));
      setSessions(finished);
      setLoading(false);
    });
  }

  useEffect(() => { loadData(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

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

  function handleExportJSON() {
    const sel = sessions.filter((sw) => selected.has(sw.session.id));
    const payload = {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: Date.now(),
      sessions: sel.map((sw) => sw.session),
      sets: sel.flatMap((sw) => sw.sets),
    };
    downloadText(JSON.stringify(payload, null, 2), `haltere-log-${Date.now()}.json`, 'application/json');
  }

  function handleExportCSV() {
    const sel = sessions.filter((sw) => selected.has(sw.session.id));
    downloadText(setsToCSV(sel), `haltere-log-${Date.now()}.csv`, 'text/csv');
  }

  function handleDelete() {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      deleteTimer.current = setTimeout(() => setDeleteConfirm(false), 3000);
      return;
    }
    void openStore().then(async (store) => {
      for (const id of selected) {
        await store.deleteSession(id);
      }
      loadData();
    });
    exitEditMode();
  }

  const selectedCount = selected.size;

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headRow}>
          <div>
            <h1 className={styles.title}>Workout Log</h1>
            <p className={styles.subtitle}>
              {loading ? 'Loading…' : sessions.length === 0 ? 'No workouts yet' : `${sessions.length} session${sessions.length !== 1 ? 's' : ''}`}
            </p>
          </div>
          <div className={styles.headerBtns}>
            {!editMode && (
              <button
                type="button"
                className={styles.editBtn}
                onClick={() => setEditMode(true)}
                aria-label="Select sessions to export or delete"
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
                onClick={() => setShowIo(true)}
                aria-label="Import or export workout history"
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
            {selectedCount === 0 ? 'Tap sessions to select' : `${selectedCount} selected`}
          </p>
        )}
      </header>

      {!loading && sessions.length === 0 && (
        <div className={styles.empty}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={styles.emptyIcon}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="16" y1="13" x2="8" y2="13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            <line x1="16" y1="17" x2="8" y2="17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <p>Complete a workout to see your log here.</p>
        </div>
      )}

      <div className={styles.list}>
        {sessions.map((sw) => (
          <SessionCard
            key={sw.session.id}
            sw={sw}
            editMode={editMode}
            selected={selected.has(sw.session.id)}
            onToggle={toggleSelect}
            onRefresh={loadData}
          />
        ))}
      </div>

      {/* Multi-select action bar */}
      {editMode && selectedCount > 0 && (
        <div className={styles.actionBar} role="toolbar" aria-label="Selected session actions">
          <button type="button" className={styles.actionBtn} onClick={handleExportJSON}>
            JSON
          </button>
          <button type="button" className={styles.actionBtn} onClick={handleExportCSV}>
            CSV
          </button>
          <button
            type="button"
            className={`${styles.actionBtn} ${deleteConfirm ? styles.actionBtnConfirm : styles.actionBtnDanger}`}
            onClick={handleDelete}
          >
            {deleteConfirm ? 'Confirm delete?' : 'Delete'}
          </button>
        </div>
      )}

      {showIo && (
        <ImportExportSheet
          onDismiss={() => {
            setShowIo(false);
            loadData();
          }}
        />
      )}
    </main>
  );
}

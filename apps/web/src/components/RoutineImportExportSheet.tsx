'use client';

import { useRef, useState } from 'react';
import {
  loadRoutines,
  saveRoutines,
  generateId,
  type Routine,
} from '@/lib/routines';
import { triggerDownload } from '@/lib/workoutIo';
import styles from './ImportExportSheet.module.css';

interface Props {
  onDismiss: () => void;
  onImported: (routines: Routine[]) => void;
}

type Tab = 'export' | 'import' | 'guide';

function parseRoutineFile(text: string): Routine[] {
  const parsed = JSON.parse(text) as unknown;
  // Accept either { routines: [...] } envelope or a bare array
  const arr = Array.isArray(parsed)
    ? parsed
    : (parsed as Record<string, unknown>).routines;
  if (!Array.isArray(arr)) throw new Error('Expected a routines array');
  return arr as Routine[];
}

export function RoutineImportExportSheet({ onDismiss, onImported }: Props) {
  const [tab, setTab] = useState<Tab>('export');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onBackdropClick = (e: React.MouseEvent) => {
    if (sheetRef.current && !sheetRef.current.contains(e.target as Node)) {
      onDismiss();
    }
  };

  function handleExport() {
    const routines = loadRoutines();
    const payload = {
      version: '1.0.0',
      exportedAt: Date.now(),
      routines,
    };
    const now = new Date().toISOString().slice(0, 10);
    triggerDownload(JSON.stringify(payload, null, 2), `haltere-routines-${now}.json`, 'application/json');
    setStatus(`Downloaded haltere-routines-${now}.json`);
  }

  async function handleImportFile(file: File) {
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const incoming = parseRoutineFile(text);
      const existing = loadRoutines();
      const existingIds = new Set(existing.map((r) => r.id));

      let added = 0;
      const merged = [...existing];
      for (const r of incoming) {
        if (existingIds.has(r.id)) continue;
        // Assign a new id if it collides to be safe, preserve original if unique
        const routine: Routine = {
          ...r,
          id: r.id ?? generateId('r'),
        };
        merged.push(routine);
        added++;
      }
      saveRoutines(merged);
      onImported(merged);
      setStatus(
        added > 0
          ? `Added ${added} routine${added !== 1 ? 's' : ''}. ${incoming.length - added > 0 ? `${incoming.length - added} already existed (skipped).` : ''}`
          : 'No new routines — all already exist.',
      );
    } catch (err) {
      setStatus(`Import failed: ${err instanceof Error ? err.message : 'invalid file'}`);
    } finally {
      setBusy(false);
    }
  }

  const exampleRoutine = {
    id: 'my-routine',
    name: 'My Push Day',
    description: '3 days · chest, shoulders, triceps',
    days: [
      {
        id: 'my-push',
        name: 'Push',
        exercises: [
          {
            exerciseId: 'bench-press',
            name: 'Bench Press',
            sets: 4,
            repsMin: 6,
            repsMax: 10,
            targetRir: 2,
          },
        ],
      },
    ],
  };

  return (
    <div
      className={styles.backdrop}
      onClick={onBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label="Import / Export routines"
    >
      <div className={styles.sheet} ref={sheetRef}>
        <div className={styles.handle} aria-hidden="true" />
        <h2 className={styles.heading}>Routines</h2>

        <div className={styles.tabs} role="tablist">
          {(['export', 'import', 'guide'] as Tab[]).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={`${styles.tabBtn} ${tab === t ? styles.tabActive : ''}`}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div className={styles.body}>
          {tab === 'export' && (
            <div className={styles.exportSection}>
              <p className={styles.desc}>
                Download all your routines as JSON. Share them or back them up.
              </p>
              <div className={styles.exportBtns}>
                <button
                  type="button"
                  className={styles.exportBtn}
                  onClick={handleExport}
                  disabled={busy}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="7 10 12 15 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Download JSON
                </button>
              </div>
              <p className={styles.hint}>
                Routines are exported as JSON. You can re-import them on another device.
              </p>
            </div>
          )}

          {tab === 'import' && (
            <div className={styles.importSection}>
              <p className={styles.desc}>
                Import routines from a JSON file. Existing routines (same ID) are skipped — re-importing is safe.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                className={styles.fileInput}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleImportFile(file);
                }}
              />
              <button
                type="button"
                className={styles.exportBtn}
                onClick={() => fileRef.current?.click()}
                disabled={busy}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="17 8 12 3 7 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                Choose file (.json)
              </button>
            </div>
          )}

          {tab === 'guide' && (
            <div className={styles.guideSection}>
              <p className={styles.desc}>
                Routine JSON format. Each routine has days, each day has exercises.
              </p>
              <pre className={styles.codeBlock}>
                {JSON.stringify(exampleRoutine, null, 2)}
              </pre>
              <div className={styles.tableWrap}>
                <table className={styles.guideTable}>
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Type</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { f: 'id', t: 'string', n: 'Unique identifier' },
                      { f: 'name', t: 'string', n: 'Routine display name' },
                      { f: 'description', t: 'string', n: 'Short description' },
                      { f: 'days[].id', t: 'string', n: 'Unique day identifier' },
                      { f: 'days[].name', t: 'string', n: 'Day name (e.g. Push)' },
                      { f: 'days[].exercises[].exerciseId', t: 'string', n: 'Exercise catalogue ID' },
                      { f: 'days[].exercises[].sets', t: 'number', n: 'Target sets' },
                      { f: 'days[].exercises[].repsMin', t: 'number', n: 'Rep range lower bound' },
                      { f: 'days[].exercises[].repsMax', t: 'number', n: 'Rep range upper bound' },
                      { f: 'days[].exercises[].targetRir', t: 'number', n: 'Target reps in reserve (0–5)' },
                    ].map((row) => (
                      <tr key={row.f}>
                        <td><code>{row.f}</code></td>
                        <td className={styles.typeCell}>{row.t}</td>
                        <td>{row.n}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {status && (
            <p className={styles.status} role="status">
              {status}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

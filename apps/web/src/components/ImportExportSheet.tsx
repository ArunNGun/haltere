'use client';

import { useEffect, useRef, useState } from 'react';
import { openStore } from '@/db/sqliteStore';
import {
  exportToCsv,
  exportToJson,
  importFromCsv,
  importFromJson,
  triggerDownload,
  IMPORT_COLUMNS,
} from '@/lib/workoutIo';
import styles from './ImportExportSheet.module.css';

interface Props {
  onDismiss: () => void;
}

type Tab = 'export' | 'import' | 'guide';

export function ImportExportSheet({ onDismiss }: Props) {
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

  async function handleExport(format: 'csv' | 'json') {
    setBusy(true);
    setStatus(null);
    try {
      const store = await openStore();
      const payload = await store.exportAll();
      const now = new Date().toISOString().slice(0, 10);
      if (format === 'csv') {
        triggerDownload(exportToCsv(payload), `haltere-${now}.csv`, 'text/csv');
      } else {
        triggerDownload(exportToJson(payload), `haltere-${now}.json`, 'application/json');
      }
      setStatus(`Downloaded haltere-${now}.${format}`);
    } catch (err) {
      setStatus(`Export failed: ${err instanceof Error ? err.message : 'unknown error'}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleImportFile(file: File) {
    setBusy(true);
    setStatus(null);
    try {
      const text = await file.text();
      const payload = file.name.endsWith('.json')
        ? importFromJson(text)
        : importFromCsv(text);

      const store = await openStore();
      const result = await store.importAll(payload);
      setStatus(
        `Imported ${result.inserted} records. ${result.skipped > 0 ? `${result.skipped} already existed (skipped).` : ''}`,
      );
    } catch (err) {
      setStatus(`Import failed: ${err instanceof Error ? err.message : 'unknown error'}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.backdrop} onClick={onBackdropClick} role="dialog" aria-modal="true" aria-label="Import / Export">
      <div className={styles.sheet} ref={sheetRef}>
        <div className={styles.handle} aria-hidden="true" />
        <h2 className={styles.heading}>Workout data</h2>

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
                Download all your workout history. Export is never paywalled, never degraded, never lossy.
              </p>
              <div className={styles.exportBtns}>
                <button
                  type="button"
                  className={styles.exportBtn}
                  onClick={() => handleExport('json')}
                  disabled={busy}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="7 10 12 15 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Download JSON
                </button>
                <button
                  type="button"
                  className={`${styles.exportBtn} ${styles.exportBtnAlt}`}
                  onClick={() => handleExport('csv')}
                  disabled={busy}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <polyline points="7 10 12 15 17 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <line x1="12" y1="15" x2="12" y2="3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                  Download CSV
                </button>
              </div>
              <p className={styles.hint}>
                JSON is complete and re-importable. CSV is spreadsheet-friendly.
              </p>
            </div>
          )}

          {tab === 'import' && (
            <div className={styles.importSection}>
              <p className={styles.desc}>
                Import from a previous export (JSON or CSV). Existing records are skipped — re-importing is safe.
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".json,.csv"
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
                Choose file (.json or .csv)
              </button>
            </div>
          )}

          {tab === 'guide' && (
            <div className={styles.guideSection}>
              <p className={styles.desc}>
                CSV format for import from other apps (Strong, Hevy, FitNotes). One set per row.
              </p>
              <div className={styles.tableWrap}>
                <table className={styles.guideTable}>
                  <thead>
                    <tr>
                      <th>Column</th>
                      <th>Required</th>
                      <th>Type</th>
                      <th>Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    {IMPORT_COLUMNS.map((col) => (
                      <tr key={col.name}>
                        <td><code>{col.name}</code></td>
                        <td>{col.required ? '✓' : '—'}</td>
                        <td className={styles.typeCell}>{col.type}</td>
                        <td><code>{col.example}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={styles.hint}>
                Rows with the same <code>date</code> and <code>session_label</code> are grouped into one session.
              </p>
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

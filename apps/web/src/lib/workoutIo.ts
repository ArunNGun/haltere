/**
 * Workout data import / export.
 *
 * Two formats:
 *   JSON  — full fidelity, round-trips perfectly. The canonical format.
 *   CSV   — human-readable, compatible with external tools (Excel, Sheets).
 *
 * CLAUDE.md § 2: "Export is never paywalled, never degraded, never lossy."
 */

import type { StoredSet, StoredSession } from '@/db/store';

export interface ExportPayload {
  schemaVersion: string;
  exportedAt: number;
  sessions: StoredSession[];
  sets: StoredSet[];
}

// ── CSV format spec (shown in the import guide UI) ──────────────────────────

export const IMPORT_COLUMNS = [
  {
    name: 'date',
    type: 'YYYY-MM-DD',
    required: true,
    example: '2024-01-15',
    description: 'Workout date',
  },
  {
    name: 'session_label',
    type: 'text',
    required: false,
    example: 'Push',
    description: 'Workout name or day label',
  },
  {
    name: 'exercise_name',
    type: 'text',
    required: true,
    example: 'Barbell Bench Press',
    description: 'Exercise name as it appears in the app',
  },
  {
    name: 'set_number',
    type: 'integer',
    required: true,
    example: '1',
    description: 'Set index within the exercise (1, 2, 3…)',
  },
  {
    name: 'set_type',
    type: 'warmup | normal | drop | failure',
    required: false,
    example: 'normal',
    description: 'Type of set. Defaults to "normal"',
  },
  {
    name: 'load_kg',
    type: 'decimal',
    required: true,
    example: '80.0',
    description: 'Weight in kilograms (convert from lbs: lbs ÷ 2.2046)',
  },
  {
    name: 'reps',
    type: 'integer',
    required: true,
    example: '8',
    description: 'Reps completed',
  },
  {
    name: 'rir',
    type: 'integer',
    required: false,
    example: '2',
    description: 'Reps in Reserve — how many reps left in the tank',
  },
] as const;

const CSV_HEADER = 'date,session_label,exercise_id,exercise_name,set_number,set_type,load_kg,reps,rir';

function csvEscape(v: string): string {
  if (v.includes(',') || v.includes('"') || v.includes('\n')) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}

// ── Export ──────────────────────────────────────────────────────────────────

export function exportToCsv(payload: ExportPayload): string {
  const sessionMap = new Map(payload.sessions.map((s) => [s.id, s]));
  const rows: string[] = [CSV_HEADER];

  const sorted = [...payload.sets].sort((a, b) => a.performedAt - b.performedAt);

  for (const set of sorted) {
    const session = sessionMap.get(set.sessionId);
    const date = session
      ? new Date(session.startedAt).toISOString().slice(0, 10)
      : new Date(set.performedAt).toISOString().slice(0, 10);
    const label = session?.label ?? '';
    const rir = set.rir !== null ? String(set.rir) : '';
    const cols = [
      date,
      label,
      set.exerciseId,
      '', // exercise_name placeholder — populated by UI layer that has access to exercise-db
      String(set.idx + 1),
      set.setType,
      String(set.loadKg),
      String(set.reps),
      rir,
    ];
    rows.push(cols.map(csvEscape).join(','));
  }
  return rows.join('\n');
}

export function exportToJson(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

// ── Import ──────────────────────────────────────────────────────────────────

function parseCsv(csv: string): Record<string, string>[] {
  const lines = csv.trim().split('\n');
  if (lines.length < 2) return [];

  const headers = splitCsvRow(lines[0]!).map((h) => h.trim().toLowerCase());
  const result: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!line) continue;
    const values = splitCsvRow(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx]?.trim() ?? '';
    });
    result.push(row);
  }
  return result;
}

function splitCsvRow(row: string): string[] {
  const cols: string[] = [];
  let inQuotes = false;
  let current = '';

  for (let i = 0; i < row.length; i++) {
    const ch = row[i]!;
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cols.push(current);
  return cols;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function importFromCsv(csv: string): { sessions: StoredSession[]; sets: StoredSet[] } {
  const rows = parseCsv(csv);
  const sessions = new Map<string, StoredSession>();
  const sets: StoredSet[] = [];

  for (const row of rows) {
    const date = row['date'] ?? '';
    const label = row['session_label'] ?? row['label'] ?? '';
    const exerciseName = row['exercise_name'] ?? '';
    const exerciseId = row['exercise_id'] ?? (slugify(exerciseName) || 'unknown');
    const setNumber = parseInt(row['set_number'] ?? '1', 10);
    const setType = (row['set_type'] ?? 'normal') as StoredSet['setType'];
    const loadKg = parseFloat(row['load_kg'] ?? '0');
    const reps = parseInt(row['reps'] ?? '0', 10);
    const rir = row['rir'] ? parseInt(row['rir'], 10) : null;

    if (!date || isNaN(loadKg) || isNaN(reps)) continue;

    const sessionKey = `${date}:${label}`;
    if (!sessions.has(sessionKey)) {
      const startedAt = new Date(date + 'T00:00:00Z').getTime();
      sessions.set(sessionKey, {
        id: `import-${sessionKey}`,
        startedAt,
        endedAt: startedAt + 3600_000, // assume 1h
        budgetMin: 60,
        label: label || date,
      });
    }

    const session = sessions.get(sessionKey)!;
    const setId = `import-${sessionKey}-${exerciseId}-${setNumber}`;
    sets.push({
      id: setId,
      sessionId: session.id,
      exerciseId,
      idx: setNumber - 1,
      loadKg,
      reps,
      rir: isNaN(rir as number) ? null : rir,
      setType: ['warmup', 'normal', 'drop', 'failure'].includes(setType) ? setType : 'normal',
      performedAt: session.startedAt + (setNumber - 1) * 120_000,
      note: null,
    });
  }

  return {
    sessions: [...sessions.values()],
    sets,
  };
}

export function importFromJson(json: string): { sessions: StoredSession[]; sets: StoredSet[] } {
  const payload = JSON.parse(json) as ExportPayload;
  return {
    sessions: Array.isArray(payload.sessions) ? payload.sessions : [],
    sets: Array.isArray(payload.sets) ? payload.sets : [],
  };
}

// ── Download helpers (browser-only) ─────────────────────────────────────────

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

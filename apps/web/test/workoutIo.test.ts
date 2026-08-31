/**
 * Tests for apps/web/src/lib/workoutIo.ts
 */
import { describe, it, expect } from 'vitest';
import {
  exportToCsv,
  exportToJson,
  importFromCsv,
  importFromJson,
  IMPORT_COLUMNS,
  type ExportPayload,
} from '../src/lib/workoutIo';
import type { StoredSession, StoredSet } from '../src/db/store';

function makePayload(): ExportPayload {
  const session: StoredSession = {
    id: 'sess-1',
    startedAt: new Date('2024-01-15T10:00:00Z').getTime(),
    endedAt: new Date('2024-01-15T11:00:00Z').getTime(),
    budgetMin: 60,
    label: 'Push',
  };
  const sets: StoredSet[] = [
    {
      id: 'set-1',
      sessionId: 'sess-1',
      exerciseId: 'bb-bench',
      idx: 0,
      loadKg: 80,
      reps: 8,
      rir: 2,
      setType: 'normal',
      performedAt: new Date('2024-01-15T10:05:00Z').getTime(),
      note: null,
    },
    {
      id: 'set-2',
      sessionId: 'sess-1',
      exerciseId: 'bb-bench',
      idx: 1,
      loadKg: 80,
      reps: 7,
      rir: 1,
      setType: 'normal',
      performedAt: new Date('2024-01-15T10:10:00Z').getTime(),
      note: null,
    },
  ];
  return { schemaVersion: '1.0.0', exportedAt: Date.now(), sessions: [session], sets };
}

// ── IMPORT_COLUMNS spec ───────────────────────────────────────────────────

describe('IMPORT_COLUMNS', () => {
  it('has 8 columns', () => {
    expect(IMPORT_COLUMNS.length).toBe(8);
  });

  it('date and exercise_name and load_kg and reps are required', () => {
    const required = IMPORT_COLUMNS.filter((c) => c.required).map((c) => c.name);
    expect(required).toContain('date');
    expect(required).toContain('exercise_name');
    expect(required).toContain('load_kg');
    expect(required).toContain('reps');
  });
});

// ── exportToCsv ───────────────────────────────────────────────────────────

describe('exportToCsv', () => {
  it('produces a CSV string with header and data rows', () => {
    const csv = exportToCsv(makePayload());
    const lines = csv.split('\n');
    expect(lines[0]).toMatch(/date.*exercise_id.*load_kg.*reps/);
    expect(lines.length).toBe(3); // header + 2 sets
  });

  it('includes the correct date', () => {
    const csv = exportToCsv(makePayload());
    expect(csv).toContain('2024-01-15');
  });

  it('handles empty data', () => {
    const csv = exportToCsv({ schemaVersion: '1.0.0', exportedAt: 0, sessions: [], sets: [] });
    expect(csv.split('\n').length).toBe(1); // header only
  });
});

// ── exportToJson ──────────────────────────────────────────────────────────

describe('exportToJson', () => {
  it('produces valid JSON', () => {
    const json = exportToJson(makePayload());
    expect(() => JSON.parse(json)).not.toThrow();
  });

  it('round-trips sessions and sets', () => {
    const payload = makePayload();
    const json = exportToJson(payload);
    const parsed = JSON.parse(json) as ExportPayload;
    expect(parsed.sessions).toHaveLength(1);
    expect(parsed.sets).toHaveLength(2);
  });
});

// ── importFromJson ────────────────────────────────────────────────────────

describe('importFromJson', () => {
  it('imports sessions and sets from a JSON string', () => {
    const payload = makePayload();
    const json = exportToJson(payload);
    const result = importFromJson(json);
    expect(result.sessions).toHaveLength(1);
    expect(result.sets).toHaveLength(2);
  });

  it('handles missing arrays gracefully', () => {
    const result = importFromJson('{"schemaVersion":"1.0.0","exportedAt":0}');
    expect(result.sessions).toHaveLength(0);
    expect(result.sets).toHaveLength(0);
  });
});

// ── importFromCsv ─────────────────────────────────────────────────────────

describe('importFromCsv', () => {
  const csv = `date,session_label,exercise_name,set_number,set_type,load_kg,reps,rir
2024-01-15,Push,Barbell Bench Press,1,normal,80.0,8,2
2024-01-15,Push,Barbell Bench Press,2,normal,80.0,7,1
2024-01-16,Pull,Cable Curl,1,normal,20.0,12,`;

  it('groups rows into sessions by date+label', () => {
    const result = importFromCsv(csv);
    expect(result.sessions).toHaveLength(2);
  });

  it('imports all sets', () => {
    const result = importFromCsv(csv);
    expect(result.sets).toHaveLength(3);
  });

  it('maps rir=empty to null', () => {
    const result = importFromCsv(csv);
    const curlSet = result.sets.find((s) => s.exerciseId.includes('cable'));
    expect(curlSet?.rir).toBeNull();
  });

  it('sets correct loadKg and reps', () => {
    const result = importFromCsv(csv);
    expect(result.sets[0]!.loadKg).toBe(80);
    expect(result.sets[0]!.reps).toBe(8);
    expect(result.sets[0]!.rir).toBe(2);
  });

  it('defaults setType to normal for unknown values', () => {
    const csv2 = `date,exercise_name,set_number,load_kg,reps\n2024-01-15,Squat,1,100,5`;
    const result = importFromCsv(csv2);
    expect(result.sets[0]!.setType).toBe('normal');
  });

  it('skips rows with missing required fields', () => {
    const csv2 = `date,exercise_name,load_kg,reps\n,Squat,100,5\n2024-01-15,Squat,,5`;
    const result = importFromCsv(csv2);
    expect(result.sets).toHaveLength(0);
  });

  it('handles quoted fields with commas', () => {
    const csv2 = `date,session_label,exercise_name,set_number,load_kg,reps\n2024-01-15,"Push, Day 1","Bench Press",1,80,8`;
    const result = importFromCsv(csv2);
    expect(result.sessions[0]!.label).toBe('Push, Day 1');
    expect(result.sets).toHaveLength(1);
  });

  it('produces stable IDs for the same data (idempotent import)', () => {
    const r1 = importFromCsv(csv);
    const r2 = importFromCsv(csv);
    expect(r1.sets[0]!.id).toBe(r2.sets[0]!.id);
    expect(r1.sessions[0]!.id).toBe(r2.sessions[0]!.id);
  });
});

/**
 * Tests for the MemoryStore implementation in apps/web/src/db/store.ts
 *
 * MemoryStore is the guaranteed-always-present fallback (prerender + Safari private).
 * It must be correct — it IS the production path for a subset of users.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryStore, SCHEMA_VERSION, type StoredSet, type StoredSession } from '../src/db/store';

function makeSession(overrides: Partial<StoredSession> = {}): StoredSession {
  return {
    id: 'sess-1',
    startedAt: 1_700_000_000_000,
    endedAt: null,
    budgetMin: 60,
    label: 'Push',
    ...overrides,
  };
}

function makeSet(overrides: Partial<StoredSet> = {}): StoredSet {
  return {
    id: 'set-1',
    sessionId: 'sess-1',
    exerciseId: 'bb-bench',
    idx: 0,
    loadKg: 80,
    reps: 8,
    rir: 2,
    setType: 'normal',
    performedAt: 1_700_000_060_000,
    note: null,
    ...overrides,
  };
}

describe('MemoryStore', () => {
  let store: MemoryStore;

  beforeEach(() => {
    store = new MemoryStore();
  });

  it('reports kind = memory', () => {
    expect(store.kind).toBe('memory');
  });

  // ── Session lifecycle ────────────────────────────────────────────────────

  it('starts with no current session', async () => {
    expect(await store.currentSession()).toBeNull();
  });

  it('creates a session and retrieves it', async () => {
    const sess = makeSession();
    await store.startSession(sess);
    const current = await store.currentSession();
    expect(current?.id).toBe('sess-1');
    expect(current?.endedAt).toBeNull();
  });

  it('ends a session', async () => {
    await store.startSession(makeSession());
    await store.endSession('sess-1', 1_700_000_999_000);
    const current = await store.currentSession();
    expect(current).toBeNull(); // ended sessions are not "current"
  });

  it('currentSession returns the newest open session', async () => {
    await store.startSession(makeSession({ id: 'a', startedAt: 1000 }));
    await store.startSession(makeSession({ id: 'b', startedAt: 2000 }));
    const current = await store.currentSession();
    expect(current?.id).toBe('b');
  });

  // ── Set CRUD ─────────────────────────────────────────────────────────────

  it('adds and retrieves sets for a session', async () => {
    await store.startSession(makeSession());
    const s1 = makeSet({ id: 'set-1', idx: 0 });
    const s2 = makeSet({ id: 'set-2', idx: 1 });
    await store.addSet(s1);
    await store.addSet(s2);
    const sets = await store.setsForSession('sess-1');
    expect(sets.length).toBe(2);
    expect(sets[0]!.idx).toBe(0);
    expect(sets[1]!.idx).toBe(1);
  });

  it('updates a set field', async () => {
    await store.addSet(makeSet());
    await store.updateSet('set-1', { reps: 10 });
    const sets = await store.setsForSession('sess-1');
    expect(sets[0]!.reps).toBe(10);
  });

  it('deletes a set', async () => {
    await store.addSet(makeSet());
    await store.deleteSet('set-1');
    expect(await store.setsForSession('sess-1')).toHaveLength(0);
  });

  // ── lastPerformance ──────────────────────────────────────────────────────

  it('returns last performance for an exercise', async () => {
    await store.startSession(makeSession({ id: 's1', startedAt: 1000 }));
    await store.addSet(makeSet({ id: 'a', sessionId: 's1', exerciseId: 'bb-bench', loadKg: 60 }));

    await store.startSession(makeSession({ id: 's2', startedAt: 2000 }));
    await store.addSet(makeSet({ id: 'b', sessionId: 's2', exerciseId: 'bb-bench', loadKg: 80 }));

    const last = await store.lastPerformance('bb-bench');
    expect(last.length).toBe(1);
    expect(last[0]!.loadKg).toBe(80);
  });

  it('returns empty for unknown exercise', async () => {
    expect(await store.lastPerformance('ghost-exercise')).toHaveLength(0);
  });

  // ── exportAll / importAll ────────────────────────────────────────────────

  it('exportAll returns all data with correct schema version', async () => {
    await store.startSession(makeSession());
    await store.addSet(makeSet());
    const exported = await store.exportAll();
    expect(exported.schemaVersion).toBe(SCHEMA_VERSION);
    expect(exported.sessions).toHaveLength(1);
    expect(exported.sets).toHaveLength(1);
  });

  it('importAll inserts new records', async () => {
    const result = await store.importAll({
      sessions: [makeSession()],
      sets: [makeSet()],
    });
    expect(result.inserted).toBe(2);
    expect(result.skipped).toBe(0);
  });

  it('importAll is idempotent — re-importing skips duplicates', async () => {
    await store.importAll({ sessions: [makeSession()], sets: [makeSet()] });
    const result = await store.importAll({ sessions: [makeSession()], sets: [makeSet()] });
    expect(result.inserted).toBe(0);
    expect(result.skipped).toBe(2);
  });
});

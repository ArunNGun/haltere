/**
 * The local store interface.
 *
 * Two implementations sit behind this:
 *
 *   sqlite  - @sqlite.org/sqlite-wasm with the opfs-sahpool VFS, in a dedicated Worker
 *   memory  - used during static export prerender, in Safari private browsing (which has NO
 *             OPFS at all), and as the automatic fallback whenever OPFS is unavailable
 *
 * The queries are pure functions returning {sql, params} so they can be unit-tested in Node
 * without a browser. See queries.ts.
 *
 * INVARIANT (CLAUDE.md section 8): everything except `sets`, `sessions` and preferences is derived
 * and rebuildable by replaying the log. That is what makes the engine safely versionable.
 */

export interface StoredSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  idx: number;
  loadKg: number;
  reps: number;
  rir: number | null;
  setType: 'warmup' | 'normal' | 'failure' | 'drop';
  performedAt: number;
  note: string | null;
}

export interface StoredSession {
  id: string;
  startedAt: number;
  endedAt: number | null;
  budgetMin: number;
  label: string;
}

export interface HaltereStore {
  readonly kind: 'sqlite' | 'local' | 'memory';
  init(): Promise<void>;
  startSession(session: Omit<StoredSession, 'endedAt'>): Promise<void>;
  endSession(id: string, at: number): Promise<void>;
  currentSession(): Promise<StoredSession | null>;
  addSet(set: StoredSet): Promise<void>;
  updateSet(id: string, patch: Partial<StoredSet>): Promise<void>;
  deleteSet(id: string): Promise<void>;
  /** Delete a session and all its sets. */
  deleteSession(id: string): Promise<void>;
  setsForSession(sessionId: string): Promise<StoredSet[]>;
  /** Most recent performance of an exercise, optionally scoped to a routine label. */
  lastPerformance(exerciseId: string, routineLabel?: string): Promise<StoredSet[]>;
  /** Full export. Never paywalled, never degraded, never lossy. */
  exportAll(): Promise<{ schemaVersion: string; exportedAt: number; sessions: StoredSession[]; sets: StoredSet[] }>;
  importAll(payload: { sessions: StoredSession[]; sets: StoredSet[] }): Promise<{ inserted: number; skipped: number }>;
}

export const SCHEMA_VERSION = '1.0.0';

/**
 * In-memory store.
 *
 * Not a toy: it is the prerender path and the private-browsing path, so it has to be correct.
 */
export class MemoryStore implements HaltereStore {
  readonly kind = 'memory' as const;
  private sessions = new Map<string, StoredSession>();
  private sets = new Map<string, StoredSet>();

  async init(): Promise<void> {}

  async startSession(session: Omit<StoredSession, 'endedAt'>): Promise<void> {
    this.sessions.set(session.id, { ...session, endedAt: null });
  }

  async endSession(id: string, at: number): Promise<void> {
    const s = this.sessions.get(id);
    if (s) this.sessions.set(id, { ...s, endedAt: at });
  }

  async currentSession(): Promise<StoredSession | null> {
    const open = [...this.sessions.values()].filter((s) => s.endedAt === null);
    open.sort((a, b) => b.startedAt - a.startedAt);
    return open[0] ?? null;
  }

  async addSet(set: StoredSet): Promise<void> {
    this.sets.set(set.id, set);
  }

  async updateSet(id: string, patch: Partial<StoredSet>): Promise<void> {
    const s = this.sets.get(id);
    if (s) this.sets.set(id, { ...s, ...patch });
  }

  async deleteSet(id: string): Promise<void> {
    this.sets.delete(id);
  }

  async deleteSession(id: string): Promise<void> {
    for (const [setId, set] of this.sets) {
      if (set.sessionId === id) this.sets.delete(setId);
    }
    this.sessions.delete(id);
  }

  async setsForSession(sessionId: string): Promise<StoredSet[]> {
    return [...this.sets.values()]
      .filter((s) => s.sessionId === sessionId)
      .sort((a, b) => a.idx - b.idx || a.performedAt - b.performedAt);
  }

  async lastPerformance(exerciseId: string, routineLabel?: string): Promise<StoredSet[]> {
    const candidates = [...this.sets.values()].filter((s) => s.exerciseId === exerciseId && !s.note?.startsWith('__'));
    if (candidates.length === 0) return [];

    const bySession = new Map<string, StoredSet[]>();
    for (const s of candidates) {
      const list = bySession.get(s.sessionId) ?? [];
      list.push(s);
      bySession.set(s.sessionId, list);
    }

    let best: StoredSet[] = [];
    let bestAt = -Infinity;
    for (const [sessionId, list] of bySession) {
      const session = this.sessions.get(sessionId);
      if (!session) continue;
      // The semantics toggle: "last time in THIS routine" fixes the classic false comparison
      // between a heavy day and a light day of the same lift.
      if (routineLabel !== undefined && session.label !== routineLabel) continue;
      if (session.startedAt > bestAt) {
        bestAt = session.startedAt;
        best = list;
      }
    }
    return best.sort((a, b) => a.idx - b.idx);
  }

  async exportAll() {
    return {
      schemaVersion: SCHEMA_VERSION,
      exportedAt: Date.now(),
      sessions: [...this.sessions.values()],
      sets: [...this.sets.values()],
    };
  }

  async importAll(payload: { sessions: StoredSession[]; sets: StoredSet[] }) {
    let inserted = 0;
    let skipped = 0;
    for (const s of payload.sessions) {
      if (this.sessions.has(s.id)) skipped += 1;
      else {
        this.sessions.set(s.id, s);
        inserted += 1;
      }
    }
    for (const s of payload.sets) {
      // Idempotent by construction: re-importing the same file must never duplicate rows.
      if (this.sets.has(s.id)) skipped += 1;
      else {
        this.sets.set(s.id, s);
        inserted += 1;
      }
    }
    return { inserted, skipped };
  }
}

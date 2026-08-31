/**
 * localStorage-backed store.
 *
 * Used when OPFS / SQLite WASM is unavailable (Safari, older browsers) but localStorage is
 * present. Data persists across page reloads and browser restarts within the same origin.
 *
 * Capacity: ~5 MB. A dedicated lifter logs ~6,500 sets/year × ~200 bytes = ~1.3 MB/year.
 * Good for 3–4 years before hitting the limit. When it fills, writes fail silently and the
 * app degrades gracefully. Users with serious long-term history should be on the SQLite path.
 *
 * INVARIANT: every key is a flat map serialised as JSON. We re-read from localStorage on
 * every call so the data is consistent even if another tab writes concurrently.
 */

import { MemoryStore, SCHEMA_VERSION, type HaltereStore, type StoredSession, type StoredSet } from './store';

const LS_SESSIONS = 'haltere:ls-sessions';
const LS_SETS = 'haltere:ls-sets';

function readSessions(): Map<string, StoredSession> {
  try {
    const raw = localStorage.getItem(LS_SESSIONS);
    if (!raw) return new Map();
    const obj = JSON.parse(raw) as Record<string, StoredSession>;
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function writeSessions(map: Map<string, StoredSession>): void {
  try {
    localStorage.setItem(LS_SESSIONS, JSON.stringify(Object.fromEntries(map)));
  } catch {}
}

function readSets(): Map<string, StoredSet> {
  try {
    const raw = localStorage.getItem(LS_SETS);
    if (!raw) return new Map();
    const obj = JSON.parse(raw) as Record<string, StoredSet>;
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function writeSets(map: Map<string, StoredSet>): void {
  try {
    localStorage.setItem(LS_SETS, JSON.stringify(Object.fromEntries(map)));
  } catch {}
}

export class LocalStorageStore implements HaltereStore {
  readonly kind = 'local' as const;

  async init(): Promise<void> {}

  async startSession(session: Omit<StoredSession, 'endedAt'>): Promise<void> {
    const map = readSessions();
    map.set(session.id, { ...session, endedAt: null });
    writeSessions(map);
  }

  async endSession(id: string, at: number): Promise<void> {
    const map = readSessions();
    const s = map.get(id);
    if (s) {
      map.set(id, { ...s, endedAt: at });
      writeSessions(map);
    }
  }

  async currentSession(): Promise<StoredSession | null> {
    const open = [...readSessions().values()].filter((s) => s.endedAt === null);
    open.sort((a, b) => b.startedAt - a.startedAt);
    return open[0] ?? null;
  }

  async addSet(set: StoredSet): Promise<void> {
    const map = readSets();
    map.set(set.id, set);
    writeSets(map);
  }

  async updateSet(id: string, patch: Partial<StoredSet>): Promise<void> {
    const map = readSets();
    const s = map.get(id);
    if (s) {
      map.set(id, { ...s, ...patch });
      writeSets(map);
    }
  }

  async deleteSet(id: string): Promise<void> {
    const map = readSets();
    map.delete(id);
    writeSets(map);
  }

  async deleteSession(id: string): Promise<void> {
    const sessions = readSessions();
    sessions.delete(id);
    writeSessions(sessions);
    const sets = readSets();
    for (const [setId, set] of sets) {
      if (set.sessionId === id) sets.delete(setId);
    }
    writeSets(sets);
  }

  async setsForSession(sessionId: string): Promise<StoredSet[]> {
    return [...readSets().values()]
      .filter((s) => s.sessionId === sessionId)
      .sort((a, b) => a.idx - b.idx || a.performedAt - b.performedAt);
  }

  async lastPerformance(exerciseId: string, routineLabel?: string): Promise<StoredSet[]> {
    const sessions = readSessions();
    const candidates = [...readSets().values()].filter((s) => s.exerciseId === exerciseId);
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
      const session = sessions.get(sessionId);
      if (!session) continue;
      if (routineLabel !== undefined && session.label !== routineLabel) continue;
      if (session.startedAt > bestAt) {
        bestAt = session.startedAt;
        best = list;
      }
    }
    return best.sort((a, b) => a.idx - b.idx);
  }

  async exportAll() {
    const sessions = [...readSessions().values()].sort((a, b) => a.startedAt - b.startedAt);
    const sets = [...readSets().values()].sort((a, b) => a.performedAt - b.performedAt);
    return { schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), sessions, sets };
  }

  async importAll(payload: { sessions: StoredSession[]; sets: StoredSet[] }) {
    let inserted = 0;
    let skipped = 0;
    const sm = readSessions();
    for (const s of payload.sessions) {
      if (sm.has(s.id)) skipped += 1;
      else { sm.set(s.id, s); inserted += 1; }
    }
    writeSessions(sm);
    const sets = readSets();
    for (const s of payload.sets) {
      if (sets.has(s.id)) skipped += 1;
      else { sets.set(s.id, s); inserted += 1; }
    }
    writeSets(sets);
    return { inserted, skipped };
  }
}

/** Is localStorage available and writable? */
export function localStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const k = '__haltere_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

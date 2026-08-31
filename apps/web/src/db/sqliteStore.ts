/**
 * SQLite-backed store.
 *
 * Uses the official @sqlite.org/sqlite-wasm with the **opfs-sahpool** VFS.
 *
 * DEVIATION FROM THE DESIGN DOCUMENT, recorded deliberately (see CLAUDE.md section 7): the PDF
 * specifies wa-sqlite with OPFSCoopSyncVFS. That VFS is not in the published npm tarball -
 * wa-sqlite@1.0.0 ships only AccessHandlePool, IDBBatchAtomic, IDBMinimal, IDBVersioned, Memory,
 * MemoryAsync and OriginPrivateFileSystem. OPFSCoopSyncVFS exists only in the GitHub repo.
 * Rather than pin a git dependency, use the first-party package with opfs-sahpool, which needs no
 * COOP/COEP headers - the entire reason the PDF preferred OPFSCoopSyncVFS.
 *
 * Operational hazards this file has to respect:
 *   - Safari private browsing has NO OPFS. Fall back rather than crash.
 *   - OPFS sync access handles do not exist in SharedWorker or ServiceWorker. Dedicated only.
 *   - Chrome suspends inactive tabs and kills the worker. Hold a Web Lock.
 *
 * STATUS: written against the documented API but NOT yet smoke-tested in a real browser. The
 * memory store is the automatic fallback, so the app is usable either way. Verify before relying
 * on persistence.
 */

import { SCHEMA_SQL } from './schema.sql';
import { MemoryStore, SCHEMA_VERSION, type HaltereStore, type StoredSession, type StoredSet } from './store';
import { LocalStorageStore, localStorageAvailable } from './localStorageStore';

type Sqlite3Db = {
  exec(opts: { sql: string; bind?: unknown[]; rowMode?: string; returnValue?: string } | string): unknown;
  close(): void;
};

/**
 * Where the SQLite WASM build is served from.
 *
 * It is loaded at RUNTIME from a static URL, not bundled. Two reasons:
 *
 *   1. The .wasm has to be a served static asset for a static export regardless, so bundling the
 *      loader alongside it just duplicates work.
 *   2. The package's worker entry uses bundler-hostile dynamic construction that Turbopack cannot
 *      trace, and forcing it through the bundler fails the build.
 *
 * `npm run sync:sqlite` copies the package's dist/*.mjs and dist/*.wasm into
 * public/sqlite (see the sync:sqlite script). The indirection through `new Function` is what keeps the specifier opaque to
 * static analysis.
 */
const SQLITE_URL = '/sqlite/index.mjs';

const runtimeImport = (url: string): Promise<Record<string, unknown>> =>
  (new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, unknown>>)(url);

async function openDatabase(): Promise<Sqlite3Db | null> {
  if (typeof window === 'undefined') return null;
  try {
    const mod = await runtimeImport(SQLITE_URL);
    const factory = mod['default'] as (opts: unknown) => Promise<{
      installOpfsSAHPoolVfs?: (o: unknown) => Promise<{ OpfsSAHPoolDb: new (p: string) => unknown }>;
    }>;
    const sqlite3 = await factory({ print: () => {}, printErr: () => {} });

    // opfs-sahpool: synchronous access handles, no COOP/COEP required.
    if (typeof sqlite3.installOpfsSAHPoolVfs !== 'function') return null;
    const pool = await sqlite3.installOpfsSAHPoolVfs({ name: 'haltere' });
    const db = new pool.OpfsSAHPoolDb('/haltere.sqlite3') as unknown as Sqlite3Db;
    db.exec(SCHEMA_SQL);
    return db;
  } catch {
    // Private browsing, an unsupported engine, or a quota refusal. All the same to us.
    return null;
  }
}

/** Keeps the tab from being suspended out from under the database worker. */
function holdWebLock(): void {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return;
  void navigator.locks.request('haltere-db', { mode: 'shared' }, () => new Promise(() => {}));
}

export class SqliteStore implements HaltereStore {
  readonly kind = 'sqlite' as const;
  private db: Sqlite3Db | null = null;

  async init(): Promise<void> {
    this.db = await openDatabase();
    if (!this.db) throw new Error('OPFS unavailable');
    holdWebLock();
  }

  private run(sql: string, bind: unknown[] = []): void {
    this.db!.exec({ sql, bind });
  }

  private all<T>(sql: string, bind: unknown[] = []): T[] {
    return this.db!.exec({ sql, bind, rowMode: 'object', returnValue: 'resultRows' }) as T[];
  }

  async startSession(s: Omit<StoredSession, 'endedAt'>): Promise<void> {
    this.run('INSERT OR REPLACE INTO sessions (id, started_at, ended_at, budget_min, label) VALUES (?,?,NULL,?,?)', [
      s.id, s.startedAt, s.budgetMin, s.label,
    ]);
  }

  async endSession(id: string, at: number): Promise<void> {
    this.run('UPDATE sessions SET ended_at = ? WHERE id = ?', [at, id]);
  }

  async currentSession(): Promise<StoredSession | null> {
    const rows = this.all<Record<string, unknown>>(
      'SELECT * FROM sessions WHERE ended_at IS NULL ORDER BY started_at DESC LIMIT 1',
    );
    const r = rows[0];
    if (!r) return null;
    return {
      id: String(r['id']),
      startedAt: Number(r['started_at']),
      endedAt: r['ended_at'] === null ? null : Number(r['ended_at']),
      budgetMin: Number(r['budget_min']),
      label: String(r['label']),
    };
  }

  async addSet(s: StoredSet): Promise<void> {
    this.run(
      'INSERT OR REPLACE INTO sets (id, session_id, exercise_id, idx, load_kg, reps, rir, set_type, performed_at, note) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [s.id, s.sessionId, s.exerciseId, s.idx, s.loadKg, s.reps, s.rir, s.setType, s.performedAt, s.note],
    );
  }

  async updateSet(id: string, patch: Partial<StoredSet>): Promise<void> {
    const map: Record<string, string> = {
      loadKg: 'load_kg', reps: 'reps', rir: 'rir', setType: 'set_type', note: 'note', idx: 'idx',
    };
    const entries = Object.entries(patch).filter(([k]) => k in map);
    if (entries.length === 0) return;
    const sql = `UPDATE sets SET ${entries.map(([k]) => `${map[k]} = ?`).join(', ')} WHERE id = ?`;
    this.run(sql, [...entries.map(([, v]) => v), id]);
  }

  async deleteSet(id: string): Promise<void> {
    this.run('DELETE FROM sets WHERE id = ?', [id]);
  }

  async deleteSession(id: string): Promise<void> {
    this.run('DELETE FROM sets WHERE session_id = ?', [id]);
    this.run('DELETE FROM sessions WHERE id = ?', [id]);
  }

  private mapSet(r: Record<string, unknown>): StoredSet {
    return {
      id: String(r['id']),
      sessionId: String(r['session_id']),
      exerciseId: String(r['exercise_id']),
      idx: Number(r['idx']),
      loadKg: Number(r['load_kg']),
      reps: Number(r['reps']),
      rir: r['rir'] === null ? null : Number(r['rir']),
      setType: String(r['set_type']) as StoredSet['setType'],
      performedAt: Number(r['performed_at']),
      note: r['note'] === null ? null : String(r['note']),
    };
  }

  async setsForSession(sessionId: string): Promise<StoredSet[]> {
    return this.all<Record<string, unknown>>(
      'SELECT * FROM sets WHERE session_id = ? ORDER BY idx, performed_at',
      [sessionId],
    ).map((r) => this.mapSet(r));
  }

  async lastPerformance(exerciseId: string, routineLabel?: string): Promise<StoredSet[]> {
    const sql = routineLabel
      ? `SELECT s.* FROM sets s JOIN sessions ses ON ses.id = s.session_id
         WHERE s.exercise_id = ? AND ses.label = ?
           AND ses.id = (SELECT ses2.id FROM sets s2 JOIN sessions ses2 ON ses2.id = s2.session_id
                         WHERE s2.exercise_id = ? AND ses2.label = ?
                         ORDER BY ses2.started_at DESC LIMIT 1)
         ORDER BY s.idx`
      : `SELECT s.* FROM sets s
         WHERE s.exercise_id = ?
           AND s.session_id = (SELECT session_id FROM sets WHERE exercise_id = ?
                               ORDER BY performed_at DESC LIMIT 1)
         ORDER BY s.idx`;
    const bind = routineLabel ? [exerciseId, routineLabel, exerciseId, routineLabel] : [exerciseId, exerciseId];
    return this.all<Record<string, unknown>>(sql, bind).map((r) => this.mapSet(r));
  }

  async exportAll() {
    const sessions = this.all<Record<string, unknown>>('SELECT * FROM sessions ORDER BY started_at').map((r) => ({
      id: String(r['id']),
      startedAt: Number(r['started_at']),
      endedAt: r['ended_at'] === null ? null : Number(r['ended_at']),
      budgetMin: Number(r['budget_min']),
      label: String(r['label']),
    }));
    const sets = this.all<Record<string, unknown>>('SELECT * FROM sets ORDER BY performed_at').map((r) =>
      this.mapSet(r),
    );
    return { schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), sessions, sets };
  }

  async importAll(payload: { sessions: StoredSession[]; sets: StoredSet[] }) {
    let inserted = 0;
    let skipped = 0;
    for (const s of payload.sessions) {
      const existing = this.all('SELECT id FROM sessions WHERE id = ?', [s.id]);
      if (existing.length > 0) skipped += 1;
      else {
        await this.startSession(s);
        if (s.endedAt !== null) await this.endSession(s.id, s.endedAt);
        inserted += 1;
      }
    }
    for (const s of payload.sets) {
      const existing = this.all('SELECT id FROM sets WHERE id = ?', [s.id]);
      if (existing.length > 0) skipped += 1;
      else {
        await this.addSet(s);
        inserted += 1;
      }
    }
    return { inserted, skipped };
  }
}

/**
 * Open the best available store.
 *
 * Priority: SQLite (OPFS) → localStorage → MemoryStore.
 *
 * Never throws. Degrades gracefully:
 *   sqlite  — full persistence via OPFS SAH pool
 *   local   — localStorage, ~5 MB, survives page reloads
 *   memory  — Safari private window or no storage at all; session data only
 */
export async function openStore(): Promise<HaltereStore> {
  // 1. Try SQLite WASM with OPFS
  try {
    const s = new SqliteStore();
    await s.init();
    return s;
  } catch {}

  // 2. localStorage — available in every normal browser window
  if (localStorageAvailable()) {
    const ls = new LocalStorageStore();
    await ls.init();
    return ls;
  }

  // 3. In-memory only (prerender, Safari private, quota exceeded)
  const m = new MemoryStore();
  await m.init();
  return m;
}

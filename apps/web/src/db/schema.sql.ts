/**
 * The SQLite schema, as a string so it can ship inside the worker bundle.
 *
 * Design for 10^5 rows, not 10^7. A dedicated lifter logs ~6,500 sets a year and ~65,000 in a
 * decade, about 6.5 MB. There is no big-data problem here, which is why this is SQLite and not
 * DuckDB or PGlite.
 */

export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  started_at  INTEGER NOT NULL,
  ended_at    INTEGER,
  budget_min  INTEGER NOT NULL,
  label       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sets (
  id           TEXT PRIMARY KEY,
  session_id   TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  exercise_id  TEXT NOT NULL,
  idx          INTEGER NOT NULL,
  load_kg      REAL NOT NULL,
  reps         INTEGER NOT NULL,
  rir          REAL,
  set_type     TEXT NOT NULL DEFAULT 'normal',
  performed_at INTEGER NOT NULL,
  note         TEXT
);

-- Sets are stored individually and NEVER collapsed into "3x5", so each carries its own note,
-- RIR and timestamp. This is FitNotes' model and it is the right one.
CREATE INDEX IF NOT EXISTS idx_sets_performed  ON sets(performed_at);
CREATE INDEX IF NOT EXISTS idx_sets_exercise   ON sets(exercise_id, performed_at);
CREATE INDEX IF NOT EXISTS idx_sets_session    ON sets(session_id, idx);

-- Derived and rebuildable. Kept only so charts are O(weeks) rather than O(sets).
CREATE TABLE IF NOT EXISTS weekly_muscle_volume (
  week       TEXT NOT NULL,
  muscle_id  TEXT NOT NULL,
  frac_sets  REAL NOT NULL,
  hard_sets  REAL NOT NULL,
  tonnage    REAL NOT NULL,
  PRIMARY KEY (week, muscle_id)
);

CREATE TABLE IF NOT EXISTS exercise_e1rm_daily (
  day          TEXT NOT NULL,
  exercise_id  TEXT NOT NULL,
  level        REAL NOT NULL,
  lo95         REAL NOT NULL,
  hi95         REAL NOT NULL,
  PRIMARY KEY (day, exercise_id)
);

-- The product surface, not logging. Every engine decision lands here.
CREATE TABLE IF NOT EXISTS ledger (
  id             TEXT PRIMARY KEY,
  at             INTEGER NOT NULL,
  scope          TEXT NOT NULL,
  decision       TEXT NOT NULL,
  subject_json   TEXT NOT NULL,
  inputs_json    TEXT NOT NULL,
  rule           TEXT NOT NULL,
  why_not        TEXT,
  summary        TEXT NOT NULL,
  evidence_tier  TEXT NOT NULL,
  source         TEXT NOT NULL,
  confidence     TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  reversed_at    INTEGER
);

CREATE TABLE IF NOT EXISTS prefs (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

'use client';

import { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { budgetSensitivity, defaultGoals } from '@haltere/engine';
import { SEED_SLOTS } from '@haltere/exercise-db';
import {
  loadRoutines,
  loadActiveRoutineId,
  type Routine,
} from '@/lib/routines';
import { openStore } from '@/db/sqliteStore';
import type { StoredSession } from '@/db/store';
import { formatMinutes, formatPP } from '@/lib/format';
import styles from './page.module.css';
import { HaltereLogo } from '@/components/HaltereLogo';

const ALTERNATIVES = [
  { sessionsPerWeek: 3, minutesPerSession: 45 },
  { sessionsPerWeek: 4, minutesPerSession: 60 },
  { sessionsPerWeek: 4, minutesPerSession: 75 },
  { sessionsPerWeek: 6, minutesPerSession: 60 },
];

function NoRoutineCard() {
  return (
    <section className={styles.heroCard} aria-label="No routine enrolled">
      <div className={styles.emptyRoutine}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={styles.emptyIcon}>
          <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="16" y1="2" x2="16" y2="6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="8" y1="2" x2="8" y2="6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="3" y1="10" x2="21" y2="10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <h2 className={styles.emptyTitle}>No routine enrolled</h2>
        <p className={styles.emptyDesc}>
          Enroll in a routine to see today&rsquo;s workout here.
        </p>
        <Link href="/routines" className={styles.primary}>
          Browse Routines
        </Link>
      </div>
    </section>
  );
}

function RoutineDaysCard({ routine }: { routine: Routine }) {
  // Sessions completed this calendar week (Mon–Sun)
  const [doneDayLabels, setDoneDayLabels] = useState<Set<string>>(new Set());
  // Resume context: dayId → sessionId (loaded from localStorage)
  const [resumeMap, setResumeMap] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load resume contexts synchronously from localStorage
    const map = new Map<string, string>();
    for (const day of routine.days) {
      try {
        const raw = localStorage.getItem(`haltere:resume:${day.id}`);
        if (raw) {
          const data = JSON.parse(raw) as { sessionId?: string };
          if (data.sessionId) map.set(day.id, data.sessionId);
        }
      } catch {}
    }
    setResumeMap(map);

    void openStore().then(async (store) => {
      const payload = await store.exportAll();
      const weekStart = getWeekStart();
      const weekEnd = weekStart + 7 * 86_400_000;
      const labels = new Set(
        payload.sessions
          .filter((s) => s.endedAt !== null && s.startedAt >= weekStart && s.startedAt < weekEnd)
          .map((s) => s.label),
      );
      setDoneDayLabels(labels);
      setLoading(false);
    });
  }, [routine.days]);

  const doneCount = routine.days.filter((d) => doneDayLabels.has(d.name)).length;

  return (
    <section className={styles.routineDaysCard} aria-labelledby="routine-heading">
      <div className={styles.routineDaysHeader}>
        <div>
          <span className={styles.routineTag}>{routine.name}</span>
          <h2 id="routine-heading" className={styles.routineDaysTitle}>This week</h2>
        </div>
        {!loading && (
          <span className={styles.weekProgress}>
            <span className="num">{doneCount}</span>
            <span className={styles.weekProgressOf}>/{routine.days.length}</span>
          </span>
        )}
      </div>

      {/* Week progress bar */}
      {routine.days.length > 0 && (
        <div className={styles.weekBar} aria-hidden="true">
          <div
            className={styles.weekBarFill}
            style={{ width: `${(doneCount / routine.days.length) * 100}%` }}
          />
        </div>
      )}

      <ul className={styles.dayList}>
        {routine.days.map((day) => {
          const done = doneDayLabels.has(day.name);
          const totalSets = day.exercises.reduce((a, e) => a + e.sets, 0);
          return (
            <li key={day.id} className={`${styles.dayRow} ${done ? styles.dayDone : ''}`}>
              <div className={styles.dayRowLeft}>
                <span className={`${styles.dayCheck} ${done ? styles.dayCheckDone : ''}`} aria-hidden="true">
                  {done ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <polyline points="20 6 9 17 4 12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                <div className={styles.dayMeta}>
                  <span className={styles.dayName}>{day.name}</span>
                  <span className={styles.daySummary}>
                    <span className="num">{day.exercises.length}</span> exercises ·{' '}
                    <span className="num">{totalSets}</span> sets
                  </span>
                </div>
              </div>
              {done ? (
                <Link
                  href={`/session?day=${day.id}&routine=${routine.id}&resume=${resumeMap.get(day.id) ?? ''}`}
                  className={styles.editLink}
                  aria-label={`Edit ${day.name} workout`}
                >
                  Edit
                </Link>
              ) : (
                <Link
                  href={`/session?day=${day.id}&routine=${routine.id}`}
                  className={styles.startLink}
                  aria-label={`Start ${day.name}`}
                >
                  Start
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function getWeekStart(): number {
  const now = new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(now);
  mon.setDate(now.getDate() + diffToMon);
  mon.setHours(0, 0, 0, 0);
  return mon.getTime();
}

function calcStreak(sessions: StoredSession[]): number {
  const finished = sessions
    .filter((s) => s.endedAt !== null)
    .sort((a, b) => b.startedAt - a.startedAt);
  if (finished.length === 0) return 0;

  const dayStart = (ts: number) => {
    const d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };

  const today = dayStart(Date.now());
  const sessionDays = new Set(finished.map((s) => dayStart(s.startedAt)));

  let streak = 0;
  let checkDay = sessionDays.has(today) ? today : today - 86_400_000;
  while (sessionDays.has(checkDay)) {
    streak++;
    checkDay -= 86_400_000;
  }
  return streak;
}

function ProgressCard({ activeRoutine }: { activeRoutine: Routine | null }) {
  const [weekSets, setWeekSets] = useState<number | null>(null);
  const [weekSessions, setWeekSessions] = useState<number | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [lastSession, setLastSession] = useState<StoredSession | null>(null);

  useEffect(() => {
    void openStore().then(async (store) => {
      const payload = await store.exportAll();
      const weekStart = getWeekStart();
      const weekEnd = weekStart + 7 * 86_400_000;

      const workSets = payload.sets.filter(
        (s) => s.performedAt >= weekStart && s.performedAt < weekEnd && s.setType !== 'warmup',
      );
      const sessionIds = new Set(workSets.map((s) => s.sessionId));
      const completedSessions = payload.sessions.filter((s) => s.endedAt !== null);
      const wkSessions = completedSessions.filter((s) => sessionIds.has(s.id));

      setWeekSets(workSets.length);
      setWeekSessions(wkSessions.length);
      setStreak(calcStreak(payload.sessions));
      setLastSession(completedSessions.sort((a, b) => b.startedAt - a.startedAt)[0] ?? null);
    });
  }, []);

  if (weekSets === null) return null;
  if (weekSets === 0 && !lastSession) return null;

  const weeklyTarget = activeRoutine
    ? activeRoutine.days.reduce((a, d) => a + d.exercises.reduce((b, e) => b + e.sets, 0), 0)
    : null;
  const pct = weeklyTarget && weeklyTarget > 0 ? Math.min(100, (weekSets / weeklyTarget) * 100) : null;

  const relativeSession = lastSession
    ? (() => {
        const diffDays = Math.floor((Date.now() - lastSession.startedAt) / 86_400_000);
        if (diffDays === 0) return 'today';
        if (diffDays === 1) return 'yesterday';
        return `${diffDays}d ago`;
      })()
    : null;

  return (
    <section className={styles.card} aria-labelledby="progress-heading">
      <div className={styles.progressHead}>
        <h2 id="progress-heading" className={styles.cardTitle}>This week</h2>
        {streak >= 2 && (
          <span className={styles.streakBadge}>
            <span className="num">{streak}</span>-day streak
          </span>
        )}
      </div>

      {pct !== null && (
        <div className={styles.progressBarWrap} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className={styles.progressBarFill} style={{ width: `${pct}%` }} />
        </div>
      )}

      <div className={styles.progressStats}>
        <div className={styles.statItem}>
          <span className={`${styles.statNum} num`}>{weekSets}</span>
          <span className={styles.statLabel}>sets</span>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.statItem}>
          <span className={`${styles.statNum} num`}>{weekSessions}</span>
          <span className={styles.statLabel}>workouts</span>
        </div>
        {weeklyTarget && (
          <>
            <div className={styles.statDivider} />
            <div className={styles.statItem}>
              <span className={`${styles.statNum} num`}>{weeklyTarget}</span>
              <span className={styles.statLabel}>target</span>
            </div>
          </>
        )}
      </div>

      {lastSession && relativeSession && (
        <p className={styles.lastSession}>
          Last: <strong>{relativeSession}</strong> · {lastSession.label}
        </p>
      )}
    </section>
  );
}

function BudgetSection() {
  const BUDGET_OPTIONS = [30, 45, 60, 75, 90];
  const [minutes, setMinutes] = useState(60);

  const alternatives = useMemo(
    () => budgetSensitivity({ slots: SEED_SLOTS, goals: defaultGoals() }, ALTERNATIVES),
    [],
  );

  return (
    <section className={styles.card} aria-labelledby="tradeoff-heading">
      <h2 id="tradeoff-heading" className={styles.cardTitle}>What more time buys</h2>
      <p className={styles.cardDesc}>
        Expected muscle size change over ~12 weeks. A comparison, not a promise.
      </p>

      <div className={styles.chips} role="group" aria-label="Session length">
        {BUDGET_OPTIONS.map((m) => (
          <button
            key={m}
            type="button"
            className={styles.chip}
            aria-pressed={m === minutes}
            onClick={() => setMinutes(m)}
          >
            <span className="num">{m}</span> min
          </button>
        ))}
      </div>

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Schedule</th>
              <th scope="col" className="num">Sets</th>
              <th scope="col" className="num">Expected</th>
              <th scope="col" className="num">Per hr</th>
            </tr>
          </thead>
          <tbody>
            {alternatives.map((r) => (
              <tr key={`${r.sessionsPerWeek}x${r.minutesPerSession}`} className={r.minutesPerSession === minutes ? styles.highlighted : ''}>
                <th scope="row">
                  <span className="num">{r.sessionsPerWeek}</span>×
                  <span className="num">{r.minutesPerSession}</span> min
                </th>
                <td className="num">{r.totalSets}</td>
                <td className="num">{formatPP(r.expectedGain)}</td>
                <td className="num">{formatPP(r.gainPerHour)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className={styles.footnote}>
        Derived from Pelland et al. 2026. Evidence tier A.
      </p>
    </section>
  );
}

export default function TodayPage() {
  const [routines, setRoutines] = useState(() => loadRoutines());
  const [activeRoutineId, setActiveRoutineId] = useState<string | null>(null);

  useEffect(() => {
    setRoutines(loadRoutines());
    setActiveRoutineId(loadActiveRoutineId());
  }, []);

  const today = new Date();
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayName = dayNames[today.getDay()]!;

  const activeRoutine = activeRoutineId ? routines.find((r) => r.id === activeRoutineId) ?? null : null;

  return (
    <main id="main" className={styles.page}>
      <header className={styles.head}>
        <div className={styles.headBrand}>
          <HaltereLogo size={32} />
          <p className={styles.dateLabel}>{todayName}</p>
        </div>
        <h1 className={styles.title}>Haltere</h1>
      </header>

      {activeRoutine ? (
        <RoutineDaysCard routine={activeRoutine} />
      ) : (
        <NoRoutineCard />
      )}

      <ProgressCard activeRoutine={activeRoutine} />

      <BudgetSection />

      <p className={styles.routineLink}>
        <Link href="/routines" className={styles.textLink}>
          View all routines →
        </Link>
      </p>
    </main>
  );
}

'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import type { Slug } from 'react-muscle-highlighter';
import { ALL_BY_ID } from '@haltere/exercise-db';
import { openStore } from '@/db/sqliteStore';
import { loadUserProfile, saveUserProfile, isProfileComplete, type UserProfile } from '@/lib/routines';
import type { StoredSet } from '@/db/store';
import styles from './body.module.css';

// Load the SVG body map client-only (no SSR — it renders SVGs with window APIs)
const Body = dynamic(() => import('react-muscle-highlighter'), {
  ssr: false,
  loading: () => <div className={styles.bodyPlaceholder} aria-hidden="true" />,
});

// ── Muscle ID → highlighter slug mapping ──────────────────────────────────

const MUSCLE_TO_SLUG: Record<string, string> = {
  chest: 'chest',
  lats: 'upper-back',
  midBack: 'upper-back',
  spinalErectors: 'lower-back',
  traps: 'trapezius',
  frontDelt: 'deltoids',
  sideDelt: 'deltoids',
  rearDelt: 'deltoids',
  biceps: 'biceps',
  triceps: 'triceps',
  forearms: 'forearm',
  quads: 'quadriceps',
  hamstrings: 'hamstring',
  glutes: 'gluteal',
  calves: 'calves',
  abs: 'abs',
};

// ── Volume-adjusted recovery model ─────────────────────────────────────────
//
// Evidence tier D — engineering heuristic. No validated per-muscle recovery
// kinetics exist in the literature. Disclosed to the user as such.
//
// Model:
//   stimulus    = Σ(loadKg × reps × effortFactor × volumeContribution)
//                 per primary_mover muscle, per most-recent session.
//   effortFactor = clamp(1 − rir × 0.15, 0.25, 1.0); default 0.65 when no RIR.
//   recoveryH   = MAX_H × (1 − exp(−stimulus / K))
//
// K = 1600 is calibrated so that a moderate session
// (4 sets × 8 reps × 80 kg × effort 0.7) → ≈48 h recovery.
// For bodyweight exercises with loadKg = 0 we fall back to the user's
// bodyweight (or 70 kg if not set) so the curve still responds.

const MAX_RECOVERY_H = 72;
const K = 1600;

function effortFactor(rir: number | null): number {
  if (rir === null) return 0.65;
  return Math.max(0.25, 1 - rir * 0.15);
}

function recoveryHours(stimulus: number): number {
  if (stimulus <= 0) return 0;
  return MAX_RECOVERY_H * (1 - Math.exp(-stimulus / K));
}

function readiness(hoursSince: number, stimulus: number): number {
  const recH = recoveryHours(stimulus);
  if (recH <= 0) return 1;
  return Math.min(1, hoursSince / recH);
}

function readinessColor(r: number): string {
  if (r < 0.40) return '#c64545'; // red — still recovering
  if (r < 0.65) return '#e17055'; // orange — partial
  if (r < 0.85) return '#d4a017'; // yellow — nearly ready
  return '#5db872';               // green — ready
}

function readinessLabel(hoursSince: number, stimulus: number): string {
  const r = readiness(hoursSince, stimulus);
  const recH = recoveryHours(stimulus);
  const remainH = Math.max(0, Math.round(recH - hoursSince));
  if (r < 0.40) return `Recovering — ${remainH}h to go`;
  if (r < 0.65) return remainH > 0 ? `~${remainH}h remaining` : 'Almost ready';
  if (r < 0.85) return 'Almost ready';
  return 'Ready to train';
}

// ── Per-session stimulus aggregation ──────────────────────────────────────

interface MuscleState {
  performedAt: number;
  stimulus: number;
}

function buildRecency(sets: StoredSet[], bodyweightKg: number): Map<string, MuscleState> {
  // Group sets by session
  const bySession = new Map<string, StoredSet[]>();
  for (const s of sets) {
    const list = bySession.get(s.sessionId) ?? [];
    list.push(s);
    bySession.set(s.sessionId, list);
  }

  const result = new Map<string, MuscleState>();

  for (const sessionSets of bySession.values()) {
    // Timestamp for this session = latest performedAt among its sets
    const sessionAt = sessionSets.reduce((max, s) => (s.performedAt > max ? s.performedAt : max), 0);

    // Accumulate stimulus per slug within this session
    const sessionStim = new Map<string, number>();
    for (const set of sessionSets) {
      const record = ALL_BY_ID.get(set.exerciseId);
      if (!record) continue;
      for (const muscle of record.muscles) {
        // Only primary movers count — secondary work (synergists, stabilisers) is
        // not attributable to intentional training of that muscle.
        if (muscle.role !== 'primary_mover') continue;
        const slug = MUSCLE_TO_SLUG[muscle.muscleId];
        if (!slug) continue;

        // Use bodyweight as effective load for zero-load exercises (push-ups, pull-ups, etc.)
        const effectiveLoad = set.loadKg > 0 ? set.loadKg : bodyweightKg;
        const stim = effectiveLoad * set.reps * effortFactor(set.rir) * muscle.volumeContribution;
        sessionStim.set(slug, (sessionStim.get(slug) ?? 0) + stim);
      }
    }

    // Update result: keep the most recent session per slug
    for (const [slug, stim] of sessionStim) {
      const existing = result.get(slug);
      if (!existing || sessionAt > existing.performedAt) {
        result.set(slug, { performedAt: sessionAt, stimulus: stim });
      }
    }
  }

  return result;
}

// ── Component ──────────────────────────────────────────────────────────────

const MUSCLE_GROUPS = [
  { id: 'chest', label: 'Chest' },
  { id: 'lats', label: 'Lats' },
  { id: 'midBack', label: 'Mid-back' },
  { id: 'traps', label: 'Traps' },
  { id: 'spinalErectors', label: 'Spinal erectors' },
  { id: 'frontDelt', label: 'Front delt' },
  { id: 'sideDelt', label: 'Side delt' },
  { id: 'rearDelt', label: 'Rear delt' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'forearms', label: 'Forearms' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'calves', label: 'Calves' },
  { id: 'abs', label: 'Abs' },
];

function ProfileSetupModal({ onComplete }: { onComplete: (p: UserProfile) => void }) {
  const [units, setUnits] = useState<'kg' | 'lb'>('kg');
  const [weight, setWeight] = useState('');
  const [heightVal, setHeightVal] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | null>(null);

  const wNum = parseFloat(weight);
  const hNum = parseFloat(heightVal);
  const canContinue = !isNaN(wNum) && wNum > 0 && !isNaN(hNum) && hNum > 0 && gender !== null;

  function handleSave() {
    if (!canContinue || !gender) return;
    const bodyWeightKg = units === 'lb' ? wNum / 2.20462 : wNum;
    const heightCm = units === 'lb' ? hNum * 2.54 : hNum;
    const p: UserProfile = {
      units,
      bodyWeightKg: Math.round(bodyWeightKg * 10) / 10,
      gender,
      heightCm: Math.round(heightCm),
    };
    saveUserProfile(p);
    onComplete(p);
  }

  return (
    <div className={styles.setupOverlay} role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <div className={styles.setupCard}>
        <h2 id="setup-title" className={styles.setupTitle}>Set up your profile</h2>
        <p className={styles.setupDesc}>
          Your weight, height, and sex are needed to estimate muscle load and track recovery accurately.
        </p>

        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Units</span>
          <div className={styles.unitsToggle} role="group" aria-label="Weight units">
            {(['kg', 'lb'] as const).map((u) => (
              <button key={u} type="button"
                className={`${styles.unitBtn} ${units === u ? styles.unitBtnActive : ''}`}
                onClick={() => setUnits(u)} aria-pressed={units === u}>
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="setup-weight">Weight ({units})</label>
          <input id="setup-weight" type="number" inputMode="decimal"
            className={styles.fieldInput} placeholder="—"
            value={weight} onChange={(e) => setWeight(e.target.value)} />
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="setup-height">
            Height ({units === 'kg' ? 'cm' : 'in'})
          </label>
          <input id="setup-height" type="number" inputMode="decimal"
            className={styles.fieldInput} placeholder="—"
            value={heightVal} onChange={(e) => setHeightVal(e.target.value)} />
        </div>

        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Sex</span>
          <div className={styles.genderToggle} role="group" aria-label="Sex">
            {(['male', 'female', 'other'] as const).map((g) => (
              <button key={g} type="button"
                className={`${styles.genderBtn} ${gender === g ? styles.genderBtnActive : ''}`}
                onClick={() => setGender(g)} aria-pressed={gender === g}>
                {g === 'male' ? 'Male' : g === 'female' ? 'Female' : 'Other'}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className={styles.setupSave}
          onClick={handleSave} disabled={!canContinue}>
          Continue
        </button>
      </div>
    </div>
  );
}

export default function BodyPage() {
  const [profile, setProfile] = useState<UserProfile>({ units: 'kg', bodyWeightKg: null, gender: null, heightCm: null });
  const [showSetup, setShowSetup] = useState(false);
  const [muscleState, setMuscleState] = useState<Map<string, MuscleState>>(new Map());
  const [now, setNow] = useState(() => Date.now());
  const [viewSide, setViewSide] = useState<'front' | 'back'>('front');

  useEffect(() => {
    const p = loadUserProfile();
    setProfile(p);
    if (!isProfileComplete(p)) setShowSetup(true);
  }, []);

  useEffect(() => {
    const bodyKg = profile.bodyWeightKg ?? 70;
    void openStore().then(async (store) => {
      const payload = await store.exportAll();
      setMuscleState(buildRecency(payload.sets, bodyKg));
      setNow(Date.now());
    });
  }, [profile.bodyWeightKg]);

  function updateProfile(patch: Partial<UserProfile>) {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveUserProfile(next);
  }

  // Build the data array for the Body component
  const slugSet = new Set(Object.values(MUSCLE_TO_SLUG));
  const bodyData = [...slugSet].map((slug) => {
    const state = muscleState.get(slug);
    if (!state) return { slug: slug as Slug, color: 'var(--surface-soft)' };
    const hoursSince = (now - state.performedAt) / 3_600_000;
    const r = readiness(hoursSince, state.stimulus);
    return { slug: slug as Slug, color: readinessColor(r) };
  });

  return (
    <main id="main" className={styles.page}>
      {showSetup && (
        <ProfileSetupModal
          onComplete={(p) => {
            setProfile(p);
            setShowSetup(false);
          }}
        />
      )}

      <header className={styles.head}>
        <h1 className={styles.title}>Body</h1>
        <p className={styles.subtitle}>Muscle readiness based on training volume & effort</p>
      </header>

      {/* Profile settings — at top so values are visible before the map */}
      <section className={styles.profileSection} aria-labelledby="profile-heading">
        <h2 id="profile-heading" className={styles.sectionTitle}>Profile</h2>
        <p className={styles.profileNote}>
          Used to estimate load for bodyweight exercises. Height and sex are collected for future features and are not used in current calculations.
        </p>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="units">Units</label>
          <div className={styles.unitsToggle} role="group" aria-label="Weight units">
            {(['kg', 'lb'] as const).map((u) => (
              <button
                key={u}
                id={u === 'kg' ? 'units' : undefined}
                type="button"
                className={`${styles.unitBtn} ${profile.units === u ? styles.unitBtnActive : ''}`}
                onClick={() => updateProfile({ units: u })}
                aria-pressed={profile.units === u}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="bodyweight">
            Weight ({profile.units})
          </label>
          <input
            id="bodyweight"
            type="number"
            inputMode="decimal"
            className={styles.fieldInput}
            placeholder="—"
            value={profile.bodyWeightKg !== null ? (profile.units === 'lb' ? (profile.bodyWeightKg * 2.20462).toFixed(1) : profile.bodyWeightKg) : ''}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              if (isNaN(raw)) {
                updateProfile({ bodyWeightKg: null });
              } else {
                const kg = profile.units === 'lb' ? raw / 2.20462 : raw;
                updateProfile({ bodyWeightKg: Math.round(kg * 10) / 10 });
              }
            }}
          />
        </div>

        <div className={styles.fieldRow}>
          <label className={styles.fieldLabel} htmlFor="height">
            Height ({profile.units === 'kg' ? 'cm' : 'in'})
          </label>
          <input
            id="height"
            type="number"
            inputMode="decimal"
            className={styles.fieldInput}
            placeholder="—"
            value={profile.heightCm !== null ? (profile.units === 'lb' ? (profile.heightCm / 2.54).toFixed(1) : profile.heightCm) : ''}
            onChange={(e) => {
              const raw = parseFloat(e.target.value);
              if (isNaN(raw)) {
                updateProfile({ heightCm: null });
              } else {
                const cm = profile.units === 'lb' ? raw * 2.54 : raw;
                updateProfile({ heightCm: Math.round(cm) });
              }
            }}
          />
        </div>

        <div className={styles.fieldRow}>
          <span className={styles.fieldLabel}>Sex</span>
          <div className={styles.genderToggle} role="group" aria-label="Sex">
            {(['male', 'female', 'other'] as const).map((g) => (
              <button
                key={g}
                type="button"
                className={`${styles.genderBtn} ${profile.gender === g ? styles.genderBtnActive : ''}`}
                onClick={() => updateProfile({ gender: g })}
                aria-pressed={profile.gender === g}
              >
                {g === 'male' ? 'Male' : g === 'female' ? 'Female' : 'Other'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Side toggle */}
      <div className={styles.sideToggle} role="group" aria-label="Body view">
        <button
          type="button"
          className={`${styles.sideBtn} ${viewSide === 'front' ? styles.sideBtnActive : ''}`}
          onClick={() => setViewSide('front')}
        >
          Front
        </button>
        <button
          type="button"
          className={`${styles.sideBtn} ${viewSide === 'back' ? styles.sideBtnActive : ''}`}
          onClick={() => setViewSide('back')}
        >
          Back
        </button>
      </div>

      {/* Body map */}
      <div className={styles.bodyWrap} aria-label="Muscle readiness map" role="img">
        <Body
          data={bodyData}
          side={viewSide}
          scale={1}
          defaultFill="var(--surface-soft)"
          border="var(--hairline)"
        />
      </div>

      {/* Legend */}
      <div className={styles.legend}>
        {[
          { color: '#c64545', label: 'Still recovering' },
          { color: '#e17055', label: 'Partially recovered' },
          { color: '#d4a017', label: 'Nearly ready' },
          { color: '#5db872', label: 'Ready to train' },
        ].map((item) => (
          <span key={item.label} className={styles.legendItem}>
            <span className={styles.legendDot} style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </div>

      <p className={styles.disclaimer}>
        Volume-weighted recovery estimate. Heavier, harder sessions take longer. Tier D — engineering model, not a validated recovery predictor.
      </p>

      {/* Per-muscle list */}
      <section className={styles.muscleList} aria-labelledby="muscle-list-heading">
        <h2 id="muscle-list-heading" className={styles.sectionTitle}>Readiness by muscle</h2>
        <div className={styles.muscleGrid}>
          {MUSCLE_GROUPS.map((m) => {
            const slug = MUSCLE_TO_SLUG[m.id] ?? '';
            const state = muscleState.get(slug);
            const hoursSince = state ? (now - state.performedAt) / 3_600_000 : null;
            const r = hoursSince !== null && state ? readiness(hoursSince, state.stimulus) : null;
            const color = r !== null ? readinessColor(r) : '#3f3f3f';
            const label =
              hoursSince !== null && state
                ? readinessLabel(hoursSince, state.stimulus)
                : 'No data';

            return (
              <div key={m.id} className={styles.muscleRow}>
                <span className={styles.muscleDot} style={{ background: color }} />
                <span className={styles.muscleName}>{m.label}</span>
                <span className={styles.muscleStatus}>{label}</span>
              </div>
            );
          })}
        </div>
      </section>

    </main>
  );
}

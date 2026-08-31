# Haltere

**A training engine that allocates your effort instead of accumulating it.**

Open-source · Local-first · No account · No server

> **Status: pre-alpha.** The engine is built and tested. The app is a working skeleton — session
> logging, progression suggestions, and the adaptive rest timer work. SQLite persistence is not
> yet smoke-tested in every browser. Nothing here has been used in a real gym yet.

---

## What it is

Every other app in this category answers *"how much should I train?"* with a number it cannot
justify. Haltere answers with a budget, a price per set, and a written record of the arithmetic.

Three apps do genuine science-based volume autoregulation. All three ratchet weekly sets upward
based on user feedback, and all three have the identical top complaint — one has a support article
titled "Why is the app giving me so many sets?". The failure is structural: **volume is increased
open-loop, against no budget.** Nobody asks how long you have.

Haltere treats a training week as a constrained allocation problem. You state a budget. The engine
allocates sets to maximise expected adaptation within it, and stops when the best remaining set is
no longer worth the time.

---

## How it works

### 1. Install it — no app store required

Haltere is a Progressive Web App. Open it in Chrome, Safari, or Firefox and add it to your home
screen. It works offline after the first load. Your data lives in SQLite on your device and never
leaves it.

### 2. Set a time budget

On the Today screen, tap the budget chip and set how long you have for training today — 30, 45,
60 minutes, or anything you like. The engine uses this as a hard constraint, not a suggestion.

### 3. Start a session

The engine allocates exercises from your active routine, ordered by marginal value: the set that
buys the most muscle or strength per minute goes first. Each exercise shows the prescribed load,
rep range, and target reps-in-reserve (RIR) for the set.

### 4. Log sets

Tap into a session row to expand it. Each set gets three fields:

| Field | What to enter |
|---|---|
| **Load** | Weight in kg or lb |
| **Reps** | Reps you actually completed |
| **RIR** | How many more reps you could have done |

The input path is synchronous — no database awaits are in a keystroke's path, so nothing drops
when you type fast between sets.

### 5. Progression suggestions

After you complete the top of a rep range across consecutive sessions, the engine suggests a load
increase. Suggestions are based on double-progression (Tier D — a sound convention with no
randomised trials as an independent variable; the app says so).

Every suggestion writes a Ledger entry: the rule that fired, the inputs, the alternative rejected,
and the evidence tier (A through D). Nothing is silent.

### 6. Adaptive rest timer

A rest timer starts automatically after you log a set. It uses your logged RIR and session fatigue
to estimate optimal rest. You can dismiss it immediately — it is a prompt, not a gate. The screen
stays awake during the rest period via the Wake Lock API.

### 7. Review and edit logs

The Logs screen shows a full session history. Expand any session to see every set — load, reps,
and RIR logged at the time. Tap **Edit sets** within an expanded session to correct any values;
changes persist immediately to the local database.

### 8. Export your data

Your data is yours. Export a CSV of your full set history at any time, free, with no degradation.
The export is complete: replaying the set log is enough to reconstruct every derived state.

---

## Features

- **Budgeted allocation** — the only engine that asks how long you have and prices every set
- **Marginal-value programming** — volume decided by equalising return per minute from a peer-reviewed dose–response curve, not by ratcheting toward an unvalidated ceiling
- **Calibrated RIR measurement** — self-reported reps-in-reserve carries a population bias of about one rep with a between-person SD of 1.45; the engine learns *your* bias
- **Noise-gated decisions** — two consecutive sets at 1.5σ before anything changes, per user; 100% sensitivity to a real decline, 4.2% false-alarm rate on a plateau
- **Radical explainability** — every decision writes a Ledger entry with the rule, inputs, rejected alternative, and evidence tier
- **Locked exercises** — exercises the engine may never rotate out; the loudest unmet demand in the market
- **Dark mode from day one** — a named churn reason at one competitor, paywalled at another; here it is free
- **Three colour themes** — Haltere (warm terracotta), Mossy Hollow (forest green), Lavender Lullaby (soft purple)
- **Offline-first PWA** — installs from the browser, works with no signal, uses SQLite in the browser via OPFS
- **No account, no server** — nothing is uploaded; nothing requires a login

---

## The engine

Two equations underpin every decision in the allocator:

```
g_hyp(s) = 1.836 × (√(s+1) − 1)        expected % muscle size change at s fractional weekly sets
g_str(s) = 15.720 − 16.350 / (s+1)      expected % strength change

dg_hyp/ds = 0.918 / √(s+1)              what the next hypertrophy set is worth
dg_str/ds = 16.350 / (s+1)²             what the next strength set is worth
```

`s` is **fractional** weekly sets. A direct set for the target muscle counts as 1.0. An indirect
contribution counts per-exercise (not a flat 0.5 — a flat 0.5 is the most-hated number in Hevy's
product). Fractional counting beat both alternatives on all four Bayes-factor comparisons: Tier A.

Divide the derivative by the minutes a set costs and every programming decision becomes arithmetic:
at ten weekly sets a muscle gains 0.277 points per extra set; a lateral raise costs 1.75 minutes,
a heavy squat 4.2. The engine adds whichever set buys the most per minute and stops when the best
remaining one falls below the budget floor.

Curves refitted from Pelland et al. 2026, *Sports Medicine* 56(2), and verified numerically
against their published means to within 0.11 pp (hypertrophy) and 0.05 pp (strength).

---

## Honesty

Roughly a third of the parameters a training engine needs have **no validated value anywhere in
the published literature**. Competing products ship them as science. Haltere registers every
constant with an evidence tier, visible in code and in the app's Uncertainty screen:

| Tier | Meaning | Count |
|---|---|---|
| **A** | Meta-analysis or well-powered replicated RCT | 11 |
| **B** | Single good study, or defensible derivation from Tier A | 8 |
| **C** | Editorial prior — coherent, plausible, untested | 21 |
| **D** | Engineering convention with no empirical support | 1 |

Double progression is the one Tier D entry. It has zero randomised trials as an independent
variable. It is a good convention and the app says so explicitly.

### What Haltere declines to ship

These are absent on purpose — reasons for each are in `CLAUDE.md §5` and the foundational document:

- ACWR / acute:chronic workload ratio (statistically artefactual; r = 0.52 reproduced from random numbers)
- HRV as a daily training gate (no HRV-guided resistance-training RCT exists)
- Wearable "readiness" / "recovery" scores
- Sex, age, or experience multipliers on volume or reps-at-1RM
- Menstrual-cycle periodisation (pooled effect ES = −0.06, GRADE low)
- EMG-derived exercise rankings
- Effective reps as a displayed metric
- Velocity-derived 1RM for load prescription (pooled SEE 9.8%)
- Joint-angle "form scores" from a phone camera (best monocular error is 60 mm; the faults you would flag are 2–5 cm)
- Injury-risk prediction of any kind

Soreness is collected for triage and UX. It **never** modulates load.

---

## Project structure

```
packages/engine        @haltere/engine       Apache-2.0
  The science library. No DOM, no I/O, no runtime dependencies.
  101 tests. Runs in Node, a browser thread, or a worker, unchanged.

packages/exercise-db   @haltere/exercise-db  Apache-2.0
  Exercise schema and seed catalogue. 18 exercises, full muscle vectors.
  11 tests. Per-asset licence fields are first-class in the schema.

apps/web               @haltere/web          AGPL-3.0
  The PWA. Next.js 16.3 static export, SQLite WASM with OPFS SAH Pool
  VFS in a dedicated Worker, Serwist service worker, offline-first.
```

The licence split is deliberate. A PWA is never "distributed", so plain GPL's copyleft never
triggers — AGPL is the only licence that closes the network loophole. The two packages are
Apache-2.0 so other projects can use them.

---

## Getting started (development)

```bash
# Install
npm install

# Build the packages first — the app consumes built output, not raw TS
npm run build:packages

# Dev server
npm run dev
# → http://localhost:3000
```

```bash
# Tests (112 across both packages)
npm test

# Type check
npm run typecheck

# Production build (static export → apps/web/out/)
npm run build
```

The SQLite path requires Chrome or a browser with OPFS support. `MemoryStore` is the automatic
fallback so the app is usable either way. Safari private browsing has no OPFS — IndexedDB fallback
is on the roadmap.

---

## What is not built yet

- Browser smoke test of the SQLite path
- Wiring the Session screen to the store (renders in local state; nothing persists yet)
- Plan / Progress / Library / Ledger / Uncertainty screens
- Import from Strong, Hevy, FitNotes, Fitbod — this is the growth channel, coming early
- Exercise media (the hardest constraint; killed an 8,411-star predecessor)
- IndexedDB fallback for Safari private browsing

---

## Documentation

- `CLAUDE.md` — working notes. Decisions that are expensive to rediscover. Read before modifying.
- `docs/Haltere - Foundational Design Document.pdf` — 86 pages. Evidence review, market analysis,
  full engine spec, product design, technical architecture. Section references in `CLAUDE.md` point into it.
- `docs/DESIGN.md` — brand and design tokens.

---

## Licence

`AGPL-3.0-or-later` for the application (`apps/web`).  
`Apache-2.0` for `@haltere/engine` and `@haltere/exercise-db`.

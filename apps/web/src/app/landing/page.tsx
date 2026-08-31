import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './landing.module.css';

export const metadata: Metadata = {
  title: 'Haltere — train with a budget, not a counter',
  description:
    'An open-source, local-first strength and hypertrophy app. Allocates your effort instead of accumulating it. No account, no server, everything stays on your device.',
};

const GITHUB_URL = 'https://github.com/ArunNGun/haltere';

const FEATURES = [
  {
    eyebrow: 'Volume budget',
    title: 'A budget, not a target',
    body: 'Every set has a price. The engine tells you what the next set actually buys in muscle or strength gain, and when the return drops below the cost of the time. No arbitrary weekly set targets. Just the marginal value of the next rep.',
  },
  {
    eyebrow: 'Transparent engine',
    title: 'Every decision has a receipt',
    body: 'Each recommendation writes a Ledger entry: the rule that fired, the inputs, the alternative rejected, and the evidence tier. Tier A is a replicated RCT. Tier D is an engineering convention. You always know which is which.',
  },
  {
    eyebrow: 'Offline-first PWA',
    title: 'Works without a connection',
    body: 'Install it from the browser. Open it in the gym with no signal. Your full session history, routines, and engine state live in SQLite on your device. Nothing is uploaded, nothing requires a login.',
  },
  {
    eyebrow: 'Open source',
    title: 'Fork the science library',
    body: 'The engine is Apache-2.0 and ships with no DOM or I/O dependencies. Run it in Node, a browser thread, or a worker. The exercise database is a separate Apache-2.0 package so other apps can use it too.',
  },
];

const ALSO = [
  {
    title: 'No made-up numbers',
    body: "ACWR, HRV training gates, wearable readiness scores, EMG rankings. Haltere doesn't ship them because the evidence isn't there.",
  },
  {
    title: 'Real export',
    body: 'Export is never paywalled, never degraded, never lossy. Your data is yours to move.',
  },
  {
    title: 'Fractional set counting',
    body: 'Direct sets count as 1.0. Indirect as 0.5. But per-exercise, not a flat rate. Because a flat 0.5 is the most-hated number in competing apps.',
  },
  {
    title: 'Evidence tiers on everything',
    body: 'Every coefficient, default, and rule carries a tier in both the code and the UI. The Uncertainty screen lists every guess the engine is making.',
  },
  {
    title: 'Dark mode from day one',
    body: "A named churn reason for at least one competitor that paywalled it. It's here, it's free, it works.",
  },
  {
    title: 'No soreness modulation',
    body: 'Soreness is collected for triage. It never adjusts load. Because the literature says it should not.',
  },
];

const STATS = [
  { n: '2', label: 'equations the whole engine rests on' },
  { n: 'A', label: 'tier evidence for fractional set counting' },
  { n: '0', label: 'bytes of your data leave the device' },
  { n: '∞', label: 'free, open-source, forever' },
];

function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-label="Haltere"
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      {/* Barbell bar */}
      <rect x="4" y="18.5" width="32" height="3" rx="1.5" fill="currentColor" opacity="0.15" />
      {/* Left plate stack */}
      <rect x="4" y="13" width="6" height="14" rx="2" fill="var(--accent)" />
      {/* Right plate stack */}
      <rect x="30" y="13" width="6" height="14" rx="2" fill="var(--accent)" />
      {/* Center collar left */}
      <rect x="10" y="16" width="4" height="8" rx="1" fill="var(--accent-active)" />
      {/* Center collar right */}
      <rect x="26" y="16" width="4" height="8" rx="1" fill="var(--accent-active)" />
    </svg>
  );
}

export default function LandingPage() {
  return (
    <main className={styles.root}>
      {/* Nav */}
      <nav className={styles.nav}>
        <span className={styles.navBrand}>
          <Logo size={30} />
          <span className={styles.navName}>Haltere</span>
        </span>
        <span className={styles.navActions}>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.navLink}
          >
            GitHub
          </a>
          <Link href="/" className={styles.navCta}>
            Open app
          </Link>
        </span>
      </nav>

      {/* Hero */}
      <section className={styles.hero}>
        <div className={styles.heroGlow} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            <span className={styles.badge}>
              <LockIcon />
              Open source. No account. No server.
            </span>

            <h1 className={styles.heroHeading}>
              Train with a budget,
              <br />
              <span className={styles.heroAccent}>not a counter.</span>
            </h1>

            <p className={styles.heroBody}>
              Haltere is a local-first strength and hypertrophy app that tells you the marginal
              value of your next set, not just how many you have done. Built on peer-reviewed dose
              response curves with every assumption labelled.
            </p>

            <div className={styles.heroCtas}>
              <Link href="/" className={styles.ctaPrimary}>
                Open the app
                <ArrowRight />
              </Link>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.ctaSecondary}
              >
                <CodeIcon />
                View source
              </a>
            </div>
            <p className={styles.heroNote}>Free, installable, works offline once loaded.</p>
          </div>

          <div className={styles.heroVisual} aria-hidden="true">
            <EngineArt />
          </div>
        </div>
      </section>

      {/* Stat band */}
      <section className={styles.statBand}>
        <div className={styles.statGrid}>
          {STATS.map(({ n, label }) => (
            <div key={label} className={styles.statCell}>
              <p className={styles.statNum}>{n}</p>
              <p className={styles.statLabel}>{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className={styles.features}>
        {FEATURES.map(({ eyebrow, title, body }, i) => (
          <div key={title} className={`${styles.featureRow} ${i % 2 === 1 ? styles.featureRowAlt : ''}`}>
            <div className={styles.featureCopy}>
              <span className={styles.eyebrow}>{eyebrow}</span>
              <h2 className={styles.featureTitle}>{title}</h2>
              <p className={styles.featureBody}>{body}</p>
            </div>
            <div className={styles.featureArt}>
              <FeatureIllustration index={i} />
            </div>
          </div>
        ))}
      </section>

      {/* Privacy callout */}
      <section className={styles.privacyBand}>
        <div className={styles.privacyInner}>
          <span className={styles.privacyBadge}>
            <LockIcon />
            Privacy
          </span>
          <h2 className={styles.privacyHeading}>There is no backend to leak.</h2>
          <p className={styles.privacyBody}>
            The app makes no network requests beyond the initial load. No tracking, no analytics,
            no account to compromise. Your sessions, routines, and calibration data live in SQLite
            on your device. Export a backup whenever you like.
          </p>
          <p className={styles.privacyNote}>
            That is a real guarantee and a real risk in the same breath. Nobody can read your data,
            and nobody can recover it for you either.
          </p>
        </div>
        <div className={styles.privacyArtWrap} aria-hidden="true">
          <PrivacyArt />
        </div>
      </section>

      {/* Also */}
      <section className={styles.also}>
        <h2 className={styles.alsoHeading}>And the rest of it</h2>
        <div className={styles.alsoGrid}>
          {ALSO.map(({ title, body }) => (
            <div key={title} className={styles.alsoCard}>
              <h3 className={styles.alsoTitle}>{title}</h3>
              <p className={styles.alsoBody}>{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Science note */}
      <section className={styles.scienceRow}>
        <div className={styles.scienceCard} style={{ background: 'var(--tier-a-bg)' }}>
          <h2 className={styles.scienceTitle} style={{ color: 'var(--tier-a)' }}>
            Where the numbers come from
          </h2>
          <p className={styles.scienceBody} style={{ color: 'var(--tier-a)' }}>
            The dose-response curves are refitted from Pelland et al. 2026 (Sports Medicine
            56(2)), verified numerically against the published means to within 0.11 pp for
            hypertrophy and 0.05 pp for strength. Every other parameter in the engine is labelled
            with its evidence tier. Nothing is hidden.
          </p>
        </div>
        <div className={styles.scienceCard} style={{ background: 'var(--tier-c-bg)' }}>
          <h2 className={styles.scienceTitle} style={{ color: 'var(--tier-c)' }}>
            What this does not claim
          </h2>
          <p className={styles.scienceBody} style={{ color: 'var(--tier-c)' }}>
            Double progression is Tier D. It has zero randomised trials as an independent
            variable. The app uses it because it works in practice, and it says so honestly.
            The UI never implies otherwise.
          </p>
        </div>
      </section>

      {/* CTA close */}
      <section className={styles.close}>
        <div className={styles.closeCard}>
          <Logo size={52} />
          <h2 className={styles.closeHeading}>
            Nothing to sign up for.
            <br />
            Open it and start.
          </h2>
          <p className={styles.closeBody}>
            Already logging somewhere else? Export a CSV and bring your history with you.
          </p>
          <div className={styles.heroCtas}>
            <Link href="/" className={styles.ctaPrimary}>
              Open the app <ArrowRight />
            </Link>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.ctaSecondary}
            >
              <CodeIcon />
              Star on GitHub
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <span className={styles.footerBrand}>
          <Logo size={24} />
          Haltere, built by <strong>Arun</strong>
        </span>
        <span className={styles.footerLinks}>
          <Link href="/" className={styles.footerLink}>
            App
          </Link>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={styles.footerLink}>
            GitHub
          </a>
        </span>
      </footer>
    </main>
  );
}

/* ---- Inline SVG icons ---- */

function ArrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2.5" />
      <path d="M7 11V7a5 5 0 0110 0v4" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M16 18l6-6-6-6M8 6L2 12l6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---- Illustration components ---- */

function EngineArt() {
  return (
    <div className={styles.engineArt}>
      {/* Dose-response curve illustration */}
      <svg viewBox="0 0 400 240" className={styles.engineSvg} aria-label="Marginal value curve">
        <defs>
          <linearGradient id="curveGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Grid lines */}
        {[40, 80, 120, 160, 200].map(y => (
          <line key={y} x1="40" y1={y} x2="380" y2={y} stroke="var(--hairline)" strokeWidth="1" />
        ))}
        {/* Axes */}
        <line x1="40" y1="200" x2="380" y2="200" stroke="var(--muted-soft)" strokeWidth="1.5" />
        <line x1="40" y1="20" x2="40" y2="210" stroke="var(--muted-soft)" strokeWidth="1.5" />
        {/* Fill under curve */}
        <path
          d="M40 200 Q100 60 180 130 Q240 175 380 185 L380 200 Z"
          fill="url(#curveGrad)"
        />
        {/* Hypertrophy curve */}
        <path
          d="M40 200 Q100 60 180 130 Q240 175 380 185"
          stroke="var(--accent)"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        {/* Marginal value line (derivative) */}
        <path
          d="M40 60 Q120 80 220 140 Q300 175 380 195"
          stroke="var(--info)"
          strokeWidth="1.5"
          fill="none"
          strokeDasharray="4 3"
          strokeLinecap="round"
        />
        {/* Labels */}
        <text x="200" y="220" fontSize="11" fill="var(--muted)" textAnchor="middle">Weekly sets</text>
        <text x="28" y="130" fontSize="11" fill="var(--muted)" textAnchor="middle" transform="rotate(-90 28 130)">Gain</text>
        {/* Legend */}
        <line x1="60" y1="30" x2="84" y2="30" stroke="var(--accent)" strokeWidth="2.5" />
        <text x="88" y="34" fontSize="10" fill="var(--muted)">Hypertrophy</text>
        <line x1="160" y1="30" x2="184" y2="30" stroke="var(--info)" strokeWidth="1.5" strokeDasharray="4 3" />
        <text x="188" y="34" fontSize="10" fill="var(--muted)">Marginal value</text>
      </svg>
      {/* Cards overlay */}
      <div className={styles.engineCard}>
        <span className={styles.engineCardLabel}>Next set value</span>
        <span className={styles.engineCardValue}>+0.12%</span>
      </div>
      <div className={`${styles.engineCard} ${styles.engineCardRight}`}>
        <span className={styles.engineCardLabel}>Cost</span>
        <span className={styles.engineCardValue}>4 min</span>
      </div>
    </div>
  );
}

function FeatureIllustration({ index }: { index: number }) {
  const illustrations = [
    <BudgetArt key="budget" />,
    <LedgerArt key="ledger" />,
    <OfflineArt key="offline" />,
    <OpenSourceArt key="oss" />,
  ];
  return illustrations[index] ?? illustrations[0];
}

function BudgetArt() {
  return (
    <svg viewBox="0 0 320 200" className={styles.featureSvg} aria-hidden="true">
      {/* Budget bar */}
      {[
        { x: 30, h: 60, used: true },
        { x: 80, h: 110, used: true },
        { x: 130, h: 140, used: true },
        { x: 180, h: 155, used: false, dim: true },
        { x: 230, h: 160, used: false, dim: true },
        { x: 280, h: 163, used: false, dim: true },
      ].map(({ x, h, used, dim }) => (
        <rect
          key={x}
          x={x}
          y={200 - h}
          width="30"
          height={h}
          rx="4"
          fill={used ? 'var(--accent)' : 'var(--hairline)'}
          opacity={dim ? 0.4 : 1}
        />
      ))}
      <line x1="20" y1="200" x2="320" y2="200" stroke="var(--hairline)" strokeWidth="1.5" />
      {/* Value labels */}
      <text x="45" y="195" fontSize="9" fill="var(--muted)" textAnchor="middle">set 1</text>
      <text x="95" y="195" fontSize="9" fill="var(--muted)" textAnchor="middle">set 2</text>
      <text x="145" y="195" fontSize="9" fill="var(--muted)" textAnchor="middle">set 3</text>
      {/* Budget line */}
      <line x1="20" y1="42" x2="310" y2="42" stroke="var(--accent)" strokeDasharray="6 3" strokeWidth="1.5" opacity="0.5" />
      <text x="314" y="46" fontSize="9" fill="var(--accent)">budget</text>
    </svg>
  );
}

function LedgerArt() {
  const rows = [
    { label: 'Chest sets', value: '14', tier: 'A', tierColor: 'var(--tier-a)', tierBg: 'var(--tier-a-bg)' },
    { label: 'Load increment', value: '+2.5 kg', tier: 'B', tierColor: 'var(--tier-b)', tierBg: 'var(--tier-b-bg)' },
    { label: 'Session RIR', value: '2.1', tier: 'C', tierColor: 'var(--tier-c)', tierBg: 'var(--tier-c-bg)' },
    { label: 'Rest period', value: '180 s', tier: 'D', tierColor: 'var(--tier-d)', tierBg: 'var(--tier-d-bg)' },
  ];
  return (
    <svg viewBox="0 0 320 200" className={styles.featureSvg} aria-hidden="true">
      {rows.map(({ label, value, tier, tierColor, tierBg }, i) => (
        <g key={label} transform={`translate(10, ${10 + i * 46})`}>
          <rect x="0" y="0" width="300" height="38" rx="6" fill="var(--surface)" />
          <text x="12" y="15" fontSize="11" fill="var(--muted)">{label}</text>
          <text x="12" y="30" fontSize="13" fontWeight="700" fill="var(--ink)" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</text>
          <rect x="240" y="8" width="48" height="22" rx="4" fill={tierBg} />
          <text x="264" y="24" fontSize="10" fontWeight="800" fill={tierColor} textAnchor="middle">Tier {tier}</text>
        </g>
      ))}
    </svg>
  );
}

function OfflineArt() {
  return (
    <svg viewBox="0 0 320 200" className={styles.featureSvg} aria-hidden="true">
      {/* Phone silhouette */}
      <rect x="100" y="20" width="120" height="160" rx="16" fill="var(--surface)" stroke="var(--hairline)" strokeWidth="2" />
      <rect x="115" y="40" width="90" height="120" rx="6" fill="var(--canvas)" />
      {/* Wifi off slash */}
      <circle cx="160" cy="100" r="28" fill="var(--surface)" />
      <path d="M148 112 Q160 94 172 112" stroke="var(--accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M138 104 Q160 80 182 104" stroke="var(--muted-soft)" strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.4" />
      <line x1="145" y1="88" x2="175" y2="118" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="160" cy="118" r="3" fill="var(--accent)" />
      {/* Status bar */}
      <rect x="115" y="40" width="90" height="10" rx="3" fill="var(--surface-card)" />
      <text x="125" y="49" fontSize="7" fill="var(--muted)">No signal</text>
      {/* Check mark */}
      <circle cx="200" cy="55" r="10" fill="var(--ok)" opacity="0.15" />
      <path d="M194 55 L198 59 L206 50" stroke="var(--ok)" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="160" y="145" fontSize="8" fill="var(--muted)" textAnchor="middle">Works offline</text>
    </svg>
  );
}

function OpenSourceArt() {
  return (
    <svg viewBox="0 0 320 200" className={styles.featureSvg} aria-hidden="true">
      {/* Three packages */}
      {[
        { x: 20, label: '@haltere/engine', sub: 'Apache-2.0', color: 'var(--tier-a-bg)', ink: 'var(--tier-a)' },
        { x: 120, label: '@haltere/exercise-db', sub: 'Apache-2.0', color: 'var(--tier-b-bg)', ink: 'var(--tier-b)' },
        { x: 220, label: '@haltere/web', sub: 'AGPL-3.0', color: 'var(--tier-c-bg)', ink: 'var(--tier-c)' },
      ].map(({ x, label, sub, color, ink }) => (
        <g key={label} transform={`translate(${x}, 50)`}>
          <rect x="0" y="0" width="88" height="80" rx="8" fill={color} />
          <text x="44" y="22" fontSize="9" fontWeight="700" fill={ink} textAnchor="middle">{label.split('/')[1]}</text>
          <text x="44" y="36" fontSize="8" fill={ink} textAnchor="middle" opacity="0.7">{label.split('/')[0]}</text>
          <rect x="14" y="48" width="60" height="18" rx="4" fill="white" opacity="0.6" />
          <text x="44" y="61" fontSize="8" fontWeight="600" fill={ink} textAnchor="middle">{sub}</text>
        </g>
      ))}
      {/* Arrows */}
      <line x1="108" y1="90" x2="120" y2="90" stroke="var(--muted-soft)" strokeWidth="1.5" markerEnd="url(#arr)" />
      <line x1="208" y1="90" x2="220" y2="90" stroke="var(--muted-soft)" strokeWidth="1.5" markerEnd="url(#arr)" />
      <defs>
        <marker id="arr" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="var(--muted-soft)" />
        </marker>
      </defs>
      {/* Stars */}
      {[60, 160, 260].map((x, i) => (
        <text key={x} x={x} y="165" fontSize="14" textAnchor="middle" fill="var(--warn)">★</text>
      ))}
      <text x="160" y="185" fontSize="9" fill="var(--muted)" textAnchor="middle">Open source on GitHub</text>
    </svg>
  );
}

function PrivacyArt() {
  return (
    <svg viewBox="0 0 200 180" className={styles.privacySvg} aria-hidden="true">
      {/* Device */}
      <rect x="55" y="20" width="90" height="140" rx="14" fill="rgba(255,255,255,0.15)" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" />
      <rect x="65" y="34" width="70" height="112" rx="6" fill="rgba(255,255,255,0.08)" />
      {/* Lock shield */}
      <path d="M100 50 L118 58 L118 76 Q118 90 100 98 Q82 90 82 76 L82 58 Z" fill="rgba(255,255,255,0.2)" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
      <rect x="93" y="70" width="14" height="10" rx="2" fill="rgba(255,255,255,0.7)" />
      <path d="M96 70 L96 66 Q96 62 100 62 Q104 62 104 66 L104 70" stroke="rgba(255,255,255,0.7)" strokeWidth="1.5" fill="none" />
      {/* No cloud icon */}
      <g transform="translate(75, 108)">
        <path d="M8 18 Q0 18 0 10 Q0 4 6 4 Q7 0 12 0 Q18 0 18 6 Q22 6 22 12 Q22 18 14 18" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        <line x1="4" y1="4" x2="22" y2="18" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <text x="100" y="162" fontSize="8" fill="rgba(255,255,255,0.6)" textAnchor="middle">stays on device</text>
    </svg>
  );
}

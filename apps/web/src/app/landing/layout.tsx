import type { Metadata } from 'next';

// Landing page has its own layout — no BottomNav, no ThemePicker overlay,
// no UpdatePrompt. It is a public marketing surface, not the app.
export const metadata: Metadata = {
  title: 'Haltere — train with a budget, not a counter',
  description:
    'An open-source, local-first strength and hypertrophy app. Allocates your effort instead of accumulating it. No account, no server, everything stays on your device.',
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

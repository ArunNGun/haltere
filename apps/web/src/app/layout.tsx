import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { BottomNav } from '@/components/BottomNav';
import { AppShell } from '@/components/AppShell';
import './globals.css';

export const metadata: Metadata = {
  title: 'Haltere',
  description: 'A training engine that allocates your effort instead of accumulating it.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'Haltere', statusBarStyle: 'default' },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf9f5' },
    { media: '(prefers-color-scheme: dark)', color: '#181715' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Apply stored color theme before first paint to prevent flash */}
        <Script id="theme-init" strategy="beforeInteractive">{`
          try {
            var t = localStorage.getItem('haltere:color-theme');
            if (t && t !== 'default') document.documentElement.setAttribute('data-color-theme', t);
          } catch(e) {}
        `}</Script>
        <a href="#main" className="visually-hidden">
          Skip to main content
        </a>
        <AppShell />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}

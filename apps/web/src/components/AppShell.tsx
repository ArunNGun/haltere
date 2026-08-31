'use client';

import { usePathname } from 'next/navigation';
import { ThemePicker } from './ThemePicker';
import { UpdatePrompt } from './UpdatePrompt';

/** Hides app-only chrome (theme picker, update prompt) on public surfaces like /landing. */
export function AppShell() {
  const pathname = usePathname();
  if (pathname.startsWith('/landing')) return null;
  return (
    <>
      <ThemePicker />
      <UpdatePrompt />
    </>
  );
}

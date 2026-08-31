'use client';

import { useEffect, useRef, useState } from 'react';
import { formatClock } from '@/lib/format';
import styles from './RestTimer.module.css';

/**
 * Rest timer.
 *
 * On iOS this is the ONLY reliable mechanism: Web Bluetooth does not exist, `navigator.vibrate`
 * does not exist, and background audio with the screen locked is documented to stop working after
 * about 30 seconds. So: Screen Wake Lock plus a visual cue, and be upfront in the UI that a
 * four-minute rest with the phone locked will not reliably alert you.
 *
 * Wake Lock ships in Safari 16.4 and works in Home Screen web apps from 18.4. It is released
 * whenever the page is hidden, so it has to be re-acquired on visibilitychange.
 */
export function RestTimer({ seconds, onDismiss }: { seconds: number; onDismiss: () => void }) {
  const [remaining, setRemaining] = useState(seconds);
  const [total, setTotal] = useState(seconds);
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    setRemaining(seconds);
    setTotal(seconds);
  }, [seconds]);

  useEffect(() => {
    const id = window.setInterval(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const acquire = async () => {
      if (!('wakeLock' in navigator)) return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void lock.release();
          return;
        }
        lockRef.current = lock;
      } catch {
        // Denied, or the page is not visible. Not fatal.
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire();
    };

    void acquire();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void lockRef.current?.release().catch(() => {});
      lockRef.current = null;
    };
  }, []);

  const pct = total > 0 ? ((total - remaining) / total) * 100 : 100;
  const done = remaining === 0;

  return (
    <div className={styles.bar} role="status" aria-live="polite">
      <div className={styles.fill} style={{ width: `${pct}%` }} aria-hidden="true" />
      <div className={styles.content}>
        <span className={`${styles.time} num`}>{done ? 'Rest done' : formatClock(remaining)}</span>
        <div className={styles.controls}>
          <button type="button" onClick={() => setRemaining((r) => Math.max(0, r - 15))} aria-label="Subtract 15 seconds">
            −15s
          </button>
          <button type="button" onClick={() => setRemaining((r) => r + 15)} aria-label="Add 15 seconds">
            +15s
          </button>
          <button type="button" className={styles.skip} onClick={onDismiss} aria-label="Skip rest">
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

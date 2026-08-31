'use client';

import { useEffect, useRef, useState } from 'react';
import {
  RUNNING_BUILD_ID,
  fetchServerBuildId,
  updateAvailable,
  applyUpdate,
  shouldRecheck,
  RECHECK_AFTER_MS,
} from '@/lib/update';
import styles from './UpdatePrompt.module.css';

/**
 * Registers the service worker and surfaces an update prompt when the server
 * has a newer build than the one running.
 *
 * The check runs once on mount, again whenever the tab becomes visible after
 * being hidden, and on a 6-hour timer for tabs left open all day. Every check
 * first asks shouldRecheck() so at most one network request is made per window.
 *
 * In dev mode RUNNING_BUILD_ID is "dev" and updateAvailable() always returns
 * false, so this component is inert during local development.
 */
export function UpdatePrompt() {
  const [show, setShow] = useState(false);
  const [applying, setApplying] = useState(false);
  const lastCheckedAt = useRef<number | null>(null);

  useEffect(() => {
    // Register the service worker, namespaced to this exact build so new deploys
    // install a fresh cache rather than patching an old one.
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(`/sw.js?v=${RUNNING_BUILD_ID}`)
        .catch(() => undefined);
    }

    async function check() {
      if (!shouldRecheck(lastCheckedAt.current, Date.now())) return;
      lastCheckedAt.current = Date.now();
      const serverBuildId = await fetchServerBuildId();
      if (updateAvailable({ serverBuildId, runningBuildId: RUNNING_BUILD_ID })) {
        setShow(true);
      }
    }

    void check();

    // Re-check when the user switches back to this tab after being away.
    function onVisible() {
      if (document.visibilityState === 'visible') void check();
    }
    document.addEventListener('visibilitychange', onVisible);

    // Timer for tabs left open all day without a focus change.
    const timer = setInterval(() => void check(), RECHECK_AFTER_MS);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(timer);
    };
  }, []);

  if (!show) return null;

  async function handleUpdate() {
    setApplying(true);
    await applyUpdate();
  }

  return (
    <div className={styles.toast} role="status" aria-live="polite" aria-atomic="true">
      <p className={styles.message}>Update available</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.later}
          onClick={() => setShow(false)}
          aria-label="Dismiss update notification"
        >
          Later
        </button>
        <button
          type="button"
          className={styles.update}
          onClick={() => void handleUpdate()}
          disabled={applying}
          aria-label="Install the latest version"
        >
          {applying ? 'Updating…' : 'Update'}
        </button>
      </div>
    </div>
  );
}

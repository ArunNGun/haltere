/**
 * Noticing that the server has a newer build than the one running.
 *
 * The app is offline-first: the service worker serves everything from cache, so
 * a deploy reaches nobody until they are told about it and agree. This is the
 * telling. One small, cache-bypassing request compares the build id baked into
 * this bundle against the one the server is currently publishing.
 *
 * Kept separate from the component so the comparison — which has more edge cases
 * than it looks — can be tested independently of the browser environment.
 */

/** Baked in at build time by next.config.ts, from the git SHA or a timestamp. */
export const RUNNING_BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev';

export interface UpdateCheck {
  /** The build id the server is currently serving, or null if unreachable. */
  serverBuildId: string | null;
  runningBuildId: string;
}

/**
 * Whether to offer an update.
 *
 * Every uncertain case resolves to "no". A failed fetch, an unparseable
 * response, a missing id, a dev build — none of those are evidence that an
 * update exists, and prompting on them would mean asking a reload from someone
 * who is simply offline.
 */
export function updateAvailable({ serverBuildId, runningBuildId }: UpdateCheck): boolean {
  if (!serverBuildId) return false;
  if (runningBuildId === 'dev') return false;
  return serverBuildId !== runningBuildId;
}

/**
 * Ask the server what build it is serving.
 *
 * `no-store` matters twice over: the HTTP cache would otherwise answer from a
 * previous response, and the service worker separately refuses to intercept
 * this path. Both guards together mean this is always a true network request.
 */
export async function fetchServerBuildId(signal?: AbortSignal): Promise<string | null> {
  try {
    const res = await fetch('/version.json', { cache: 'no-store', signal });
    if (!res.ok) return null;
    const body: unknown = await res.json();
    const id = (body as { buildId?: unknown } | null)?.buildId;
    return typeof id === 'string' && id.length > 0 ? id : null;
  } catch {
    // Offline, or a captive portal returning something that is not our JSON.
    return null;
  }
}

/**
 * Clear every cached asset and the worker registration, then reload.
 *
 * Heavy-handed on purpose. Selectively refreshing a cache risks a page running
 * new HTML against old JS chunks, and the failure looks like a random broken
 * screen rather than a bad update. Only ever called after a successful version
 * fetch, so the network is known to be reachable and the reload cannot strand
 * anyone offline.
 */
export async function applyUpdate(): Promise<void> {
  try {
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map((n) => caches.delete(n)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    // If clearing fails, the reload below still fetches fresh HTML from the network.
  }
  // `true` bypasses the bfcache and any in-memory copy of the old document.
  window.location.reload();
}

/** 6 hours between server checks. */
export const RECHECK_AFTER_MS = 6 * 60 * 60_000;

/**
 * Whether enough time has passed to check again.
 *
 * A clock that moved backwards (DST, NTP correction, laptop sleep) should not
 * freeze the check forever — elapsed < 0 is also treated as "recheck".
 */
export function shouldRecheck(lastCheckedAt: number | null, nowMs: number): boolean {
  if (lastCheckedAt == null) return true;
  const elapsed = nowMs - lastCheckedAt;
  return elapsed < 0 || elapsed >= RECHECK_AFTER_MS;
}

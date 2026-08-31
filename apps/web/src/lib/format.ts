/**
 * Formatting. Intl everywhere, never hardcoded formats.
 *
 * Per the Web Interface Guidelines: dates and numbers go through Intl so the app is correct in
 * every locale rather than correct in en-GB and wrong everywhere else.
 */

const numberCache = new Map<string, Intl.NumberFormat>();

function nf(locale: string, opts: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = locale + JSON.stringify(opts);
  let f = numberCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, opts);
    numberCache.set(key, f);
  }
  return f;
}

export function locale(): string {
  if (typeof navigator === 'undefined') return 'en';
  return navigator.languages?.[0] ?? navigator.language ?? 'en';
}

/** Loads render without trailing zeros: 100, 102.5, 62.75. */
export function formatLoad(kg: number, units: 'kg' | 'lb' = 'kg'): string {
  const value = units === 'kg' ? kg : kg * 2.2046226218;
  return nf(locale(), { maximumFractionDigits: 2 }).format(value);
}

export function formatLoadWithUnit(kg: number, units: 'kg' | 'lb' = 'kg'): string {
  return `${formatLoad(kg, units)} ${units}`;
}

/** Percentage points, the engine's currency. */
export function formatPP(pp: number): string {
  return nf(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(pp);
}

export function formatSets(fractional: number): string {
  return nf(locale(), { maximumFractionDigits: 1 }).format(fractional);
}

export function formatMinutes(min: number): string {
  return `${nf(locale(), { maximumFractionDigits: 0 }).format(min)} min`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatDate(at: number): string {
  return new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(new Date(at));
}

export function formatRelativeDays(at: number, now = Date.now()): string {
  const days = Math.round((at - now) / 86_400_000);
  return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(days, 'day');
}

/** A logged set, rendered for the PREVIOUS column: "82.5 x 8 @2". */
export function formatPrevious(loadKg: number, reps: number, rir: number | null, units: 'kg' | 'lb'): string {
  const base = `${formatLoad(loadKg, units)} × ${reps}`;
  return rir === null ? base : `${base} @${nf(locale(), { maximumFractionDigits: 1 }).format(rir)}`;
}

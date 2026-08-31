'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './ThemePicker.module.css';

const THEMES = [
  {
    id: 'default',
    name: 'Haltere',
    sphere: '#cc785c',
    sphereHi: '#e8a47a',
  },
  {
    id: 'mossy',
    name: 'Mossy Hollow',
    sphere: '#636B2F',
    sphereHi: '#8fa44d',
  },
  {
    id: 'lavender',
    name: 'Lavender Lullaby',
    sphere: '#8E70CF',
    sphereHi: '#B5C7EB',
  },
] as const;

type ThemeId = (typeof THEMES)[number]['id'];

function applyTheme(id: ThemeId) {
  if (id === 'default') {
    document.documentElement.removeAttribute('data-color-theme');
  } else {
    document.documentElement.setAttribute('data-color-theme', id);
  }
}

export function ThemePicker() {
  const [current, setCurrent] = useState<ThemeId>('default');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('haltere:color-theme') as ThemeId | null;
      if (stored && THEMES.some((t) => t.id === stored)) {
        setCurrent(stored);
        applyTheme(stored);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function selectTheme(id: ThemeId) {
    setCurrent(id);
    applyTheme(id);
    try { localStorage.setItem('haltere:color-theme', id); } catch {}
    setOpen(false);
  }

  const activeTheme = THEMES.find((t) => t.id === current) ?? THEMES[0]!;

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Color theme: ${activeTheme.name}. Change theme`}
        style={
          {
            '--s-color': activeTheme.sphere,
            '--s-hi': activeTheme.sphereHi,
          } as React.CSSProperties
        }
      />

      {open && (
        <div
          className={styles.popup}
          role="dialog"
          aria-label="Choose color theme"
        >
          {THEMES.map((theme) => {
            const active = current === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`${styles.sphere} ${active ? styles.sphereActive : ''}`}
                onClick={() => selectTheme(theme.id)}
                aria-pressed={active}
                aria-label={`${theme.name}${active ? ' — current' : ''}`}
                style={
                  {
                    '--s-color': theme.sphere,
                    '--s-hi': theme.sphereHi,
                  } as React.CSSProperties
                }
              >
                {active && (
                  <svg
                    className={styles.check}
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                  >
                    <polyline
                      points="20 6 9 17 4 12"
                      stroke="white"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                <span className={styles.themeName}>{theme.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

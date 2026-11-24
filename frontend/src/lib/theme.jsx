import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';

/**
 * Aurique has two canonical themes:
 *   • pearl  — day mode, warm cream + charcoal + gold accents
 *   • onyx   — evening mode, pure black + ivory + gold accents
 *
 * Mode `auto` picks pearl between 05:00 and 18:00 local, onyx otherwise.
 * The user's explicit choice overrides auto and persists in localStorage.
 */
const ThemeCtx = createContext({
  theme: 'onyx',
  mode: 'auto',
  setMode: () => {},
  cycle: () => {},
});

function resolve(mode) {
  if (mode === 'pearl' || mode === 'onyx') return mode;
  const h = new Date().getHours();
  return h >= 5 && h < 18 ? 'pearl' : 'onyx';
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => {
    try { return localStorage.getItem('aurique.theme') || 'auto'; } catch { return 'auto'; }
  });
  const theme = useMemo(() => resolve(mode), [mode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('aurique.theme', mode); } catch { /* storage disabled */ }
  }, [mode, theme]);

  // Re-resolve on the hour while in auto mode so a user who keeps the app
  // open across dawn/dusk sees the right palette without reloading.
  useEffect(() => {
    if (mode !== 'auto') return;
    const id = setInterval(() => {
      const next = resolve('auto');
      if (next !== document.documentElement.getAttribute('data-theme')) {
        document.documentElement.setAttribute('data-theme', next);
      }
    }, 60 * 1000);
    return () => clearInterval(id);
  }, [mode]);

  const cycle = () => {
    // pearl → onyx → auto → pearl …
    setMode((prev) => (prev === 'pearl' ? 'onyx' : prev === 'onyx' ? 'auto' : 'pearl'));
  };

  const value = useMemo(() => ({ theme, mode, setMode, cycle }), [theme, mode]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

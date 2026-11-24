import React from 'react';
import { Sun, Moon, SunMoon } from 'lucide-react';
import { useTheme } from '../lib/theme';

/**
 * Elegant 3-state toggle: pearl → onyx → auto. The icon reflects what the
 * NEXT tap will do, matching the mental model used in iOS appearance
 * settings. Button is 34px tall, finger-tappable, and respects the current
 * theme's hairline / surface tokens.
 */
export function ThemeToggle({ className = '' }) {
  const { mode, theme, cycle } = useTheme();

  const current = {
    pearl: { Icon: Sun,    label: 'Pearl',    next: 'onyx' },
    onyx:  { Icon: Moon,   label: 'Onyx',     next: 'auto' },
    auto:  { Icon: SunMoon, label: 'Auto',    next: 'pearl' },
  }[mode] || { Icon: Moon, label: 'Onyx', next: 'auto' };

  const Icon = current.Icon;

  return (
    <button
      type="button"
      onClick={cycle}
      data-testid="theme-toggle"
      aria-label={`Theme: ${current.label} (${theme} resolved). Tap to switch.`}
      title={`Theme: ${current.label} · Tap for ${current.next}`}
      className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border transition-colors ${className}`}
      style={{
        borderColor: 'var(--hairline-strong)',
        background: 'var(--surface-raised)',
        color: 'var(--text-secondary)',
      }}
    >
      <Icon size={13} strokeWidth={1.8} />
      <span className="text-[10px] tracking-[0.2em] uppercase">{current.label}</span>
    </button>
  );
}

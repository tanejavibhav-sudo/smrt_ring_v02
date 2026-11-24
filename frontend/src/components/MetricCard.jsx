import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { SimBadge } from './SimBadge';

/**
 * Compact metric tile matching the Lumière reference:
 *   small icon + label at top, bold value with small unit, tiny subtext.
 *
 * No big gold-gradient numbers here — those are reserved for the hero ring
 * and headline. Values use `--text-primary` so they stay crisp in both
 * Pearl (deep charcoal) and Onyx (ivory) palettes.
 */
export function MetricCard({ icon: Icon, label, value, unit, to, testId, sub, simulated = false, trend }) {
  const navigate = useNavigate();
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      onClick={to ? () => navigate(to) : undefined}
      data-testid={testId}
      className="text-left w-full rounded-[18px] px-4 py-3.5 transition-colors"
      style={{
        background: 'var(--surface-metric)',
        border: '1px solid var(--hairline)',
      }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0">
          {Icon && <Icon size={12} strokeWidth={1.6} style={{ color: 'var(--text-mute)' }} />}
          <span className="text-[9.5px] tracking-[0.22em] uppercase font-mono truncate" style={{ color: 'var(--text-mute)' }}>{label}</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {simulated && <SimBadge size="xs" label="SIM" />}
          {trend != null && (
            <span className="text-[9px] font-medium" style={{ color: trend > 0 ? 'var(--success)' : trend < 0 ? 'var(--rose)' : 'var(--text-mute)' }}>
              {trend > 0 ? '↑' : trend < 0 ? '↓' : '—'} {Math.abs(trend).toFixed(1)}%
            </span>
          )}
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-display font-medium leading-none text-[26px]" style={{ color: 'var(--text-primary)' }}>
          {value ?? '—'}
        </span>
        {unit && <span className="text-[11px]" style={{ color: 'var(--text-mute)' }}>{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-[10.5px]" style={{ color: 'var(--text-secondary)' }}>{sub}</div>}
    </motion.button>
  );
}

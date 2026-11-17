import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { GlassCard } from './GlassCard';
import { SimBadge } from './SimBadge';
import { cn } from '../lib/utils';

export function MetricCard({ icon: Icon, label, value, unit, accent = 'gold', to, trend, testId, big = false, sub, simulated = false }) {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      data-testid={testId}
    >
      <GlassCard
        onClick={to ? () => navigate(to) : undefined}
        className={cn('flex flex-col justify-between', big ? 'h-44' : 'h-32')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            {Icon && <Icon size={16} className="text-[var(--gold-300)]" strokeWidth={1.6} />}
            <span className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] truncate">{label}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {simulated && <SimBadge size="xs" label="SIM" />}
            {trend != null && (
              <span className={cn('text-[10px] font-medium', trend > 0 ? 'text-[var(--success)]' : trend < 0 ? 'text-[var(--rose)]' : 'text-[var(--ivory-mute)]')}>
                {trend > 0 ? '↑' : trend < 0 ? '↓' : '—'} {Math.abs(trend).toFixed(1)}%
              </span>
            )}
          </div>
        </div>
        <div className="flex items-baseline gap-1.5">
          <div className={cn('font-display gold-text font-light leading-none', big ? 'text-6xl' : 'text-4xl')}>
            {value ?? '—'}
          </div>
          {unit && <div className="text-xs text-[var(--ivory-mute)] mb-1">{unit}</div>}
        </div>
        {sub && <div className="text-[11px] text-[var(--ivory-mute)] tracking-wider">{sub}</div>}
      </GlassCard>
    </motion.div>
  );
}

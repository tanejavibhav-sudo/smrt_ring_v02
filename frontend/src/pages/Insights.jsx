import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { ScreenLoader } from '../components/Loader';

const PERIODS = [
  { key: 'daily', label: 'Today' },
  { key: 'weekly', label: 'Week' },
  { key: 'monthly', label: 'Month' },
];

function TrendIcon({ value }) {
  if (value == null) return <Minus size={12} className="text-[var(--ivory-mute)]" />;
  if (value > 0.5) return <TrendingUp size={12} className="text-[var(--success)]" />;
  if (value < -0.5) return <TrendingDown size={12} className="text-[var(--rose)]" />;
  return <Minus size={12} className="text-[var(--ivory-mute)]" />;
}

function Row({ label, value, unit, delta }) {
  return (
    <div className="flex items-center justify-between py-2.5">
      <div className="text-sm text-[var(--ivory-dim)]">{label}</div>
      <div className="flex items-center gap-2">
        <span className="font-display gold-text text-lg">{value ?? '\u2014'}</span>
        {unit && <span className="text-xs text-[var(--ivory-mute)]">{unit}</span>}
        <span className="flex items-center gap-1 text-[11px] text-[var(--ivory-mute)] ml-2">
          <TrendIcon value={delta} />
          {delta != null ? `${Math.abs(delta).toFixed(1)}%` : ''}
        </span>
      </div>
    </div>
  );
}

export function Insights() {
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    deviceService.insights(period).then(setData).finally(() => setLoading(false));
  }, [period]);

  return (
    <>
      <PageHeader title="Insights" subtitle={PERIODS.find((p) => p.key === period)?.label} back={false} />
      <div className="px-5 pb-6">
        <div className="flex justify-center gap-1 mb-4">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              data-testid={`period-${p.key}`}
              onClick={() => setPeriod(p.key)}
              className={`px-4 py-1.5 rounded-full text-[11px] tracking-[0.22em] uppercase transition-all ${period === p.key ? 'gold-fill text-[#1A1208] font-medium' : 'glass text-[var(--ivory-mute)]'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {loading || !data ? <ScreenLoader /> : (
          <AnimatePresence mode="wait">
            <motion.div
              key={period}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-4"
            >
              <GlassCard>
                <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Vital signs</div>
                <div className="mt-1">
                  <Row label="Heart rate (avg)" value={data.current.heart_rate_avg} unit="bpm" delta={data.deltas_percent.heart_rate_avg} />
                  <Row label="Heart rate (min)" value={data.current.heart_rate_min} unit="bpm" />
                  <Row label="Heart rate (max)" value={data.current.heart_rate_max} unit="bpm" />
                  <Row label="SpO₂ (avg)" value={data.current.spo2_avg} unit="%" delta={data.deltas_percent.spo2_avg} />
                  <Row label="Skin temp (avg)" value={data.current.temperature_avg} unit="°C" />
                </div>
              </GlassCard>
              <GlassCard>
                <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Activity</div>
                <div className="mt-1">
                  <Row label="Total steps" value={data.current.steps_total?.toLocaleString()} delta={data.deltas_percent.steps_total} />
                  <Row label="Calories" value={data.current.calories_total} unit="kcal" delta={data.deltas_percent.calories_total} />
                </div>
              </GlassCard>
              <GlassCard>
                <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Mind & body</div>
                <div className="mt-1">
                  <Row label="Stress (avg)" value={data.current.stress_avg} unit="/100" delta={data.deltas_percent.stress_avg} />
                  <Row label="Recovery (avg)" value={data.current.recovery_avg} unit="/100" delta={data.deltas_percent.recovery_avg} />
                </div>
              </GlassCard>
              <GlassCard>
                <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Sleep</div>
                <div className="mt-1">
                  <Row label="Avg duration" value={data.sleep.avg_total_minutes ? `${Math.floor(data.sleep.avg_total_minutes / 60)}h ${Math.round(data.sleep.avg_total_minutes % 60)}m` : null} />
                  <Row label="Avg deep" value={data.sleep.avg_deep_minutes ? `${Math.round(data.sleep.avg_deep_minutes)}` : null} unit="min" />
                  <Row label="Avg REM" value={data.sleep.avg_rem_minutes ? `${Math.round(data.sleep.avg_rem_minutes)}` : null} unit="min" />
                  <Row label="Avg score" value={data.sleep.avg_score} unit="/100" />
                  <Row label="Sessions" value={data.sleep.sessions} />
                </div>
              </GlassCard>
              <div className="text-[10px] text-[var(--ivory-mute)] text-center tracking-widest pt-2">
                Based on {data.current.sample_count} readings
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </>
  );
}

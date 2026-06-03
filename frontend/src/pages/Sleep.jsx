import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Moon } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { RingProgress } from '../components/RingProgress';
import { ScreenLoader } from '../components/Loader';
import { formatMinutesAsHM, formatHM } from '../lib/utils';

const STAGE_COLORS = {
  deep: '#8B6B3D',
  rem: '#E8CCAB',
  light: '#C9A36A',
  awake: '#5C4528',
};
const STAGE_LABELS = { deep: 'Deep', rem: 'REM', light: 'Light', awake: 'Awake' };

function StageRow({ stage, minutes, total }) {
  const pct = total ? (minutes / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--ivory-dim)] text-xs tracking-wide">{STAGE_LABELS[stage]}</span>
        <span className="text-[var(--ivory)] text-xs">{formatMinutesAsHM(minutes)}</span>
      </div>
      <div className="h-1.5 mt-1.5 rounded-full bg-[rgba(248,243,236,0.06)] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: STAGE_COLORS[stage] }} />
      </div>
    </div>
  );
}

export function Sleep() {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [lt, hist] = await Promise.allSettled([deviceService.sleepLatest(), deviceService.sleepHistory(7)]);
        if (lt.status === 'fulfilled') setLatest(lt.value);
        if (hist.status === 'fulfilled') setHistory(hist.value.sessions || []);
      } finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <ScreenLoader />;

  if (!latest) {
    return (
      <>
        <PageHeader title="Sleep" />
        <div className="px-5">
          <GlassCard className="text-center">
            <Moon size={32} className="mx-auto text-[var(--gold-300)]" />
            <div className="mt-3 text-[var(--ivory-dim)]">No sleep data yet. Wear your Aurique to bed tonight.</div>
          </GlassCard>
        </div>
      </>
    );
  }

  const total = latest.total_minutes;
  const weeklyAvg = history.length ? Math.round(history.reduce((a, s) => a + s.total_minutes, 0) / history.length) : null;

  return (
    <>
      <PageHeader title="Sleep" subtitle="Last night" />
      <div className="px-5 pb-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="flex items-center gap-5">
            <RingProgress value={latest.sleep_score} size={110} stroke={7} label="Score" sub={null} suffix="" />
            <div className="flex-1">
              <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">Total sleep</div>
              <div className="font-display gold-text text-3xl font-light mt-1">{formatMinutesAsHM(total)}</div>
              <div className="text-xs text-[var(--ivory-mute)] mt-1">
                {formatHM(latest.start_time)} → {formatHM(latest.end_time)}
              </div>
            </div>
          </GlassCard>
        </motion.div>

        <GlassCard className="mt-4">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Stage breakdown</div>
          <div className="flex flex-col gap-3">
            <StageRow stage="deep" minutes={latest.deep_minutes} total={total} />
            <StageRow stage="rem" minutes={latest.rem_minutes} total={total} />
            <StageRow stage="light" minutes={latest.light_minutes} total={total} />
            <StageRow stage="awake" minutes={latest.awake_minutes} total={total} />
          </div>
        </GlassCard>

        <div className="grid grid-cols-3 gap-3 mt-4">
          <GlassCard className="text-center py-3">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg HR</div>
            <div className="font-display gold-text text-2xl mt-1">{latest.avg_heart_rate}</div>
            <div className="text-[10px] text-[var(--ivory-mute)]">bpm</div>
          </GlassCard>
          <GlassCard className="text-center py-3">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg SpO₂</div>
            <div className="font-display gold-text text-2xl mt-1">{latest.avg_spo2}%</div>
          </GlassCard>
          <GlassCard className="text-center py-3">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg Temp</div>
            <div className="font-display gold-text text-2xl mt-1">{latest.avg_temp_c.toFixed(1)}</div>
            <div className="text-[10px] text-[var(--ivory-mute)]">°C</div>
          </GlassCard>
        </div>

        <GlassCard className="mt-4">
          <div className="flex items-center justify-between">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">7-day average</div>
            <div className="font-display gold-text text-xl">{weeklyAvg ? formatMinutesAsHM(weeklyAvg) : '\u2014'}</div>
          </div>
          <div className="flex items-end gap-1.5 mt-4 h-24">
            {history.slice().reverse().map((s, i) => {
              const pct = Math.min(100, (s.total_minutes / 600) * 100);
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full rounded-t-md gold-fill-soft border border-[var(--hairline-strong)]" style={{ height: `${pct}%`, background: 'linear-gradient(180deg, rgba(232,204,171,0.4), rgba(184,138,82,0.15))' }} />
                  <div className="text-[9px] text-[var(--ivory-mute)]">{new Date(s.start_time).toLocaleDateString('en', { weekday: 'narrow' })}</div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      </div>
    </>
  );
}

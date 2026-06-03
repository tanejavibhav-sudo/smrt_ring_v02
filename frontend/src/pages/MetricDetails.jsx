import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Droplet, Thermometer, Activity as ActivityIcon } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { ScreenLoader } from '../components/Loader';
import { formatHM } from '../lib/utils';

const RANGES = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
];

function MetricDetail({ metric, unit, Icon = Heart, color = '#E8CCAB', niceFormatter }) {
  const [range, setRange] = useState('day');
  const [points, setPoints] = useState([]);
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [hist, lt] = await Promise.all([deviceService.history(metric, range), deviceService.latest()]);
        if (!mounted) return;
        setPoints(hist.points || []);
        setLatest(lt);
      } finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
  }, [metric, range]);

  const values = points.map((p) => p.v);
  const avg = values.length ? (metric === 'skin_temperature_c' ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2) : Math.round(values.reduce((a, b) => a + b, 0) / values.length)) : null;
  const min = values.length ? (metric === 'skin_temperature_c' ? Math.min(...values).toFixed(2) : Math.min(...values)) : null;
  const max = values.length ? (metric === 'skin_temperature_c' ? Math.max(...values).toFixed(2) : Math.max(...values)) : null;
  const currentValue = latest?.[metric];

  if (loading) return <ScreenLoader />;

  return (
    <div className="px-5 pb-6">
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <GlassCard className="flex flex-col items-center text-center">
          <div className="relative w-32 h-32 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full pulse-ring gold-fill-soft border border-[var(--hairline-strong)]" />
            <div className="absolute inset-3 rounded-full glass flex items-center justify-center">
              <Icon size={28} className="text-[var(--gold-300)] pulse-soft" />
            </div>
          </div>
          <div className="mt-4">
            <div className="font-display gold-text text-6xl font-light leading-none" data-testid="detail-current">{niceFormatter ? niceFormatter(currentValue) : currentValue ?? '—'}</div>
            <div className="text-[var(--ivory-mute)] text-xs mt-2 tracking-[0.24em] uppercase">{unit} · Current</div>
          </div>
        </GlassCard>
      </motion.div>

      <div className="flex justify-center gap-1 mt-5">
        {RANGES.map((r) => (
          <button
            key={r.key}
            data-testid={`range-${r.key}`}
            onClick={() => setRange(r.key)}
            className={`px-4 py-1.5 rounded-full text-[11px] tracking-[0.22em] uppercase transition-all ${range === r.key ? 'gold-fill text-[#1A1208] font-medium' : 'glass text-[var(--ivory-mute)]'}`}
          >
            {r.label}
          </button>
        ))}
      </div>

      <GlassCard className="mt-4 h-64 p-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 18, right: 12, bottom: 0, left: -18 }}>
            <defs>
              <linearGradient id={`areaGrad-${metric}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="t" tickFormatter={formatHM} tick={{ fill: 'rgba(248,243,236,0.4)', fontSize: 10 }} interval="preserveStartEnd" stroke="rgba(248,243,236,0.1)" />
            <YAxis domain={['auto', 'auto']} tick={{ fill: 'rgba(248,243,236,0.4)', fontSize: 10 }} stroke="rgba(248,243,236,0.1)" />
            <Tooltip contentStyle={{ background: '#15151E', border: '1px solid rgba(201,163,106,0.3)', borderRadius: 12 }} labelFormatter={formatHM} />
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#areaGrad-${metric})`} />
          </AreaChart>
        </ResponsiveContainer>
      </GlassCard>

      <div className="grid grid-cols-3 gap-3 mt-4">
        {[{ k: 'Avg', v: avg }, { k: 'Min', v: min }, { k: 'Max', v: max }].map((s) => (
          <GlassCard key={s.k} className="text-center py-3">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">{s.k}</div>
            <div className="font-display gold-text text-2xl mt-1">{s.v ?? '—'}</div>
            <div className="text-[10px] text-[var(--ivory-mute)]">{unit}</div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}

export function HeartRate() {
  return (
    <>
      <PageHeader title="Heart Rate" subtitle="Resting & active" />
      <MetricDetail metric="heart_rate" unit="bpm" Icon={Heart} color="#E8CCAB" />
    </>
  );
}
export function SpO2() {
  return (
    <>
      <PageHeader title="Blood Oxygen" subtitle="SpO₂ saturation" />
      <MetricDetail metric="spo2" unit="%" Icon={Droplet} color="#D8B584" />
    </>
  );
}
export function Temperature() {
  return (
    <>
      <PageHeader title="Skin Temperature" subtitle="Baseline & deviation" />
      <MetricDetail metric="skin_temperature_c" unit="°C" Icon={Thermometer} color="#E5B6A9" niceFormatter={(v) => v != null ? Number(v).toFixed(1) : '—'} />
    </>
  );
}
export function Stress() {
  return (
    <>
      <PageHeader title="Stress & Recovery" subtitle="Mind · body balance" />
      <MetricDetail metric="stress" unit="/100" Icon={ActivityIcon} color="#C9A36A" />
    </>
  );
}

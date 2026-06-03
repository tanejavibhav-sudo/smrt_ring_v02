import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Droplet, Thermometer, Activity as ActivityIcon, RefreshCw, Sparkles, AlertCircle } from 'lucide-react';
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

function MetricDetail({ metric, unit, Icon = Heart, color = '#E8CCAB', niceFormatter, label = 'Reading' }) {
  const [range, setRange] = useState('day');
  const [points, setPoints] = useState([]);
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [flash, setFlash] = useState(null); // {ok, msg, value}
  const [device, setDevice] = useState(null);

  const load = async () => {
    const [hist, lt, dev] = await Promise.all([
      deviceService.history(metric, range),
      deviceService.latest().catch(() => null),
      deviceService.getDevice().catch(() => null),
    ]);
    setPoints(hist.points || []);
    setLatest(lt);
    setDevice(dev);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try { await load(); } finally { if (mounted) setLoading(false); }
    })();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metric, range]);

  const onCheckNow = async () => {
    if (checking) return;
    setChecking(true); setFlash(null);
    try {
      const bundle = await deviceService.checkNow();
      const v = bundle?.[metric];
      const display = niceFormatter ? niceFormatter(v) : v;
      setFlash({ ok: true, msg: 'New reading captured', value: display });
      await load();
    } catch (e) {
      const msg = e?.response?.data?.detail || 'Unable to take reading. Make sure your device is connected.';
      setFlash({ ok: false, msg });
    } finally {
      setChecking(false);
      setTimeout(() => setFlash(null), 4500);
    }
  };

  const values = points.map((p) => p.v);
  const avg = values.length ? (metric === 'skin_temperature_c' ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(2) : Math.round(values.reduce((a, b) => a + b, 0) / values.length)) : null;
  const min = values.length ? (metric === 'skin_temperature_c' ? Math.min(...values).toFixed(2) : Math.min(...values)) : null;
  const max = values.length ? (metric === 'skin_temperature_c' ? Math.max(...values).toFixed(2) : Math.max(...values)) : null;
  const currentValue = latest?.[metric];
  const disconnected = device && !device.connected;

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
            <AnimatePresence mode="wait">
              <motion.div
                key={String(currentValue)}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="font-display gold-text text-6xl font-light leading-none"
                data-testid="detail-current"
              >
                {niceFormatter ? niceFormatter(currentValue) : currentValue ?? '—'}
              </motion.div>
            </AnimatePresence>
            <div className="text-[var(--ivory-mute)] text-xs mt-2 tracking-[0.24em] uppercase">{unit} · Current</div>
            {latest?.timestamp && (
              <div className="text-[10px] text-[var(--ivory-mute)] mt-1">Measured {formatHM(latest.timestamp)} · {latest.source === 'manual' ? 'on demand' : 'auto'}</div>
            )}
          </div>
        </GlassCard>
      </motion.div>

      {/* Check Now CTA */}
      <motion.button
        data-testid={`metric-check-now-${metric}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={onCheckNow}
        disabled={checking || disconnected}
        className="btn-gold w-full mt-4 flex items-center justify-center gap-2"
      >
        <RefreshCw size={16} className={checking ? 'animate-spin' : ''} />
        {checking ? 'Reading…' : `Check ${label.toLowerCase()} now`}
      </motion.button>

      <AnimatePresence>
        {disconnected && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <GlassCard className="mt-3 flex items-center gap-2.5">
              <AlertCircle size={16} className="text-[var(--rose)]" />
              <div className="text-xs text-[var(--ivory-dim)]">Your device is disconnected. Reconnect to take a reading.</div>
            </GlassCard>
          </motion.div>
        )}
        {flash && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            data-testid="check-now-flash"
          >
            <GlassCard className={`mt-3 flex items-center gap-2.5 ${flash.ok ? '' : 'border-[var(--rose)]'}`}>
              {flash.ok ? <Sparkles size={16} className="text-[var(--gold-300)]" /> : <AlertCircle size={16} className="text-[var(--rose)]" />}
              <div className="flex-1 text-xs text-[var(--ivory-dim)]">{flash.msg}</div>
              {flash.ok && flash.value != null && (
                <div className="font-display gold-text text-base">{flash.value}<span className="text-[10px] text-[var(--ivory-mute)] ml-1">{unit}</span></div>
              )}
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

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
      <MetricDetail metric="heart_rate" unit="bpm" Icon={Heart} color="#E8CCAB" label="Heart rate" />
    </>
  );
}
export function SpO2() {
  return (
    <>
      <PageHeader title="Blood Oxygen" subtitle="SpO₂ saturation" />
      <MetricDetail metric="spo2" unit="%" Icon={Droplet} color="#D8B584" label="SpO₂" />
    </>
  );
}
export function Temperature() {
  return (
    <>
      <PageHeader title="Skin Temperature" subtitle="Baseline & deviation" />
      <MetricDetail metric="skin_temperature_c" unit="°C" Icon={Thermometer} color="#E5B6A9" label="Skin temp" niceFormatter={(v) => v != null ? Number(v).toFixed(1) : '—'} />
    </>
  );
}
export function Stress() {
  return (
    <>
      <PageHeader title="Stress & Recovery" subtitle="Mind · body balance" />
      <MetricDetail metric="stress" unit="/100" Icon={ActivityIcon} color="#C9A36A" label="Stress" />
    </>
  );
}
export function HRV() {
  return (
    <>
      <PageHeader title="Heart Rate Variability" subtitle="Recovery signal" />
      <MetricDetail metric="hrv_ms" unit="ms" Icon={ActivityIcon} color="#9B7BFF" label="HRV" />
    </>
  );
}

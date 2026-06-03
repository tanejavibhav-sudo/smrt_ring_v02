import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Heart, Activity as ActivityIcon, Wind, Sparkles, AlertTriangle, Info, Sun } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { RingProgress } from '../components/RingProgress';
import { ScreenLoader } from '../components/Loader';
import { formatMinutesAsHM, formatHM } from '../lib/utils';

const STAGE_COLOR = {
  deep: '#9B7BFF',
  rem: '#7FE4F0',
  light: '#CFB6FF',
  awake: '#B8D8B8',
};
const STAGE_LABEL = { deep: 'Deep sleep', rem: 'Rapid eye movement', light: 'Light sleep', awake: 'Wide awake' };
const STAGE_TOP = { deep: 0.05, light: 0.30, rem: 0.58, awake: 0.86 };
const STAGE_HEIGHT = { deep: 0.20, light: 0.20, rem: 0.20, awake: 0.10 };

const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

function StageRow({ stage, minutes, total }) {
  const pct = total ? (minutes / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--ivory-dim)] text-xs tracking-wide">{STAGE_LABEL[stage]}</span>
        <span className="text-[var(--ivory)] text-xs">{formatMinutesAsHM(minutes)}</span>
      </div>
      <div className="h-1.5 mt-1.5 rounded-full bg-[rgba(248,243,236,0.06)] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: STAGE_COLOR[stage] }} />
      </div>
    </div>
  );
}

function formatHourMin(minutes) {
  if (minutes == null) return '0Hour 0Min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}Hour ${m}Min`;
}

function SleepHypnogram({ epochs, start, end }) {
  if (!epochs || epochs.length === 0) return null;
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  const dur = Math.max(1, endMs - startMs);
  const firstTickMs = new Date(startMs).setMinutes(0, 0, 0);
  const ticks = [];
  for (let t = firstTickMs; t <= endMs + 7200000; t += 7200000) {
    if (t >= startMs - 1800000) ticks.push(t);
  }
  const W = 100;
  const H = 170;
  return (
    <div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mb-4 text-[10px] text-[var(--ivory-dim)]" data-testid="sleep-legend">
        {Object.entries(STAGE_LABEL).map(([k, label]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: STAGE_COLOR[k] }} />
            <span>{label}</span>
          </span>
        ))}
      </div>
      <div className="relative" style={{ height: H + 22 }}>
        <svg width="100%" height={H} className="absolute inset-x-0 top-0" preserveAspectRatio="none" viewBox={`0 0 ${W} ${H}`}>
          {[0.25, 0.5, 0.75].map((p, i) => (
            <line key={i} x1="0" x2={W} y1={p * H} y2={p * H} stroke="rgba(248,243,236,0.06)" strokeWidth="0.5" />
          ))}
        </svg>
        <svg width="100%" height={H} className="absolute inset-x-0 top-0" preserveAspectRatio="none" viewBox={`0 0 ${W} ${H}`} data-testid="sleep-hypnogram">
          {epochs.map((e, i) => {
            const left = ((new Date(e.timestamp).getTime() - startMs) / dur) * W;
            const w = Math.max(0.35, (5 * 60 * 1000 / dur) * W * 0.9);
            const top = (STAGE_TOP[e.stage] ?? 0.5) * H;
            const h = (STAGE_HEIGHT[e.stage] ?? 0.15) * H;
            return (
              <rect key={i} x={left} y={top} width={w} height={h} fill={STAGE_COLOR[e.stage]} rx={Math.min(0.6, w / 2)} />
            );
          })}
        </svg>
        <div className="absolute left-0 right-0 flex justify-between text-[9px] text-[var(--ivory-mute)] tracking-wider" style={{ top: H + 6 }}>
          {ticks.map((t, i) => (
            <span key={i}>{new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function StageStatRow({ stage, minutes }) {
  return (
    <GlassCard className="flex items-center justify-between py-3.5" data-testid={`stage-stat-${stage}`}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `${STAGE_COLOR[stage]}26`, border: `1px solid ${STAGE_COLOR[stage]}66` }}>
          <Moon size={16} style={{ color: STAGE_COLOR[stage] }} />
        </div>
        <span className="text-sm text-[var(--ivory-dim)]">{STAGE_LABEL[stage]}</span>
      </div>
      <span className="font-display gold-text text-lg">{formatHourMin(minutes)}</span>
    </GlassCard>
  );
}

function StageTimeline({ epochs, start, end }) {
  if (!epochs || epochs.length === 0) return null;
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  const dur = Math.max(1, endMs - startMs);
  return (
    <div>
      <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-2">Stage timeline</div>
      <div className="relative h-10 rounded-lg overflow-hidden glass">
        {epochs.map((e, i) => {
          const left = ((new Date(e.timestamp).getTime() - startMs) / dur) * 100;
          const width = (5 * 60 * 1000 / dur) * 100;
          return (
            <div
              key={i}
              className="absolute top-0 bottom-0"
              style={{ left: `${left}%`, width: `${Math.max(0.4, width)}%`, background: STAGE_COLOR[e.stage] }}
              title={`${STAGE_LABEL[e.stage]} \u00b7 ${formatHM(e.timestamp)}`}
            />
          );
        })}
      </div>
      <div className="flex justify-between text-[9px] text-[var(--ivory-mute)] mt-1">
        <span>{formatHM(start)}</span>
        <span>{formatHM(end)}</span>
      </div>
      <div className="flex flex-wrap gap-3 mt-3 text-[10px] text-[var(--ivory-mute)]">
        {Object.entries(STAGE_LABEL).map(([k, label]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: STAGE_COLOR[k] }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

function InsightCard({ insight, idx }) {
  const Icon = insight.type === 'positive' ? Sparkles : insight.type === 'warning' ? AlertTriangle : Info;
  const color = insight.type === 'positive' ? 'text-[var(--gold-300)]' : insight.type === 'warning' ? 'text-[var(--rose)]' : 'text-[var(--ivory-dim)]';
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }} data-testid={`insight-${insight.type}`}>
      <GlassCard className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full gold-fill-soft border border-[var(--hairline)] flex items-center justify-center shrink-0">
          <Icon size={16} className={color} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[var(--ivory)] text-sm font-medium">{insight.title}</div>
          <div className="text-[var(--ivory-dim)] text-xs mt-1 leading-relaxed">{insight.body}</div>
        </div>
      </GlassCard>
    </motion.div>
  );
}

function DailyView({ latest, insights }) {
  if (!latest) {
    return (
      <GlassCard className="text-center">
        <Moon size={32} className="mx-auto text-[var(--gold-300)]" />
        <div className="mt-3 text-[var(--ivory-dim)]">No sleep data yet. Wear your Aurique to bed tonight.</div>
      </GlassCard>
    );
  }
  const total = latest.total_minutes;
  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="flex items-center gap-5">
        <RingProgress value={latest.sleep_score} size={110} stroke={7} label="Score" suffix="" />
        <div className="flex-1">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">Total sleep</div>
          <div className="font-display gold-text text-3xl font-light mt-1">{formatMinutesAsHM(total)}</div>
          <div className="text-xs text-[var(--ivory-mute)] mt-1">
            {formatHM(latest.start_time)} → {formatHM(latest.end_time)}
          </div>
        </div>
      </GlassCard>

      {/* Hypnogram chart */}
      <GlassCard>
        <SleepHypnogram epochs={latest.epochs} start={latest.start_time} end={latest.end_time} />
        {/* Start / End sleep pills */}
        <div className="flex items-center gap-2 mt-4">
          <div className="flex-1 rounded-full glass border border-[var(--hairline)] flex items-center justify-between px-3.5 py-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(155,123,255,0.18)', border: '1px solid rgba(155,123,255,0.45)' }}>
                <Moon size={14} style={{ color: '#9B7BFF' }} />
              </div>
              <span className="text-[10px] tracking-[0.18em] uppercase text-[var(--ivory-mute)]">Start sleep</span>
            </div>
            <span className="font-display gold-text text-base" data-testid="sleep-start-time">{formatHM(latest.start_time)}</span>
          </div>
          <div className="flex-1 rounded-full glass border border-[var(--hairline)] flex items-center justify-between px-3.5 py-2">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(232,204,171,0.18)', border: '1px solid rgba(232,204,171,0.45)' }}>
                <Sun size={14} style={{ color: '#E8CCAB' }} />
              </div>
              <span className="text-[10px] tracking-[0.18em] uppercase text-[var(--ivory-mute)]">End sleep</span>
            </div>
            <span className="font-display gold-text text-base" data-testid="sleep-end-time">{formatHM(latest.end_time)}</span>
          </div>
        </div>
      </GlassCard>

      {/* Stage stat rows (matches reference layout) */}
      <div className="flex flex-col gap-2.5">
        <StageStatRow stage="deep" minutes={latest.deep_minutes} />
        <StageStatRow stage="light" minutes={latest.light_minutes} />
        <StageStatRow stage="rem" minutes={latest.rem_minutes} />
        <StageStatRow stage="awake" minutes={latest.awake_minutes} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] flex items-center justify-center gap-1"><Heart size={10} /> Avg HR</div>
          <div className="font-display gold-text text-2xl mt-1">{latest.avg_heart_rate}</div>
          <div className="text-[10px] text-[var(--ivory-mute)]">bpm</div>
        </GlassCard>
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] flex items-center justify-center gap-1"><ActivityIcon size={10} /> Avg HRV</div>
          <div className="font-display gold-text text-2xl mt-1">{latest.avg_hrv_ms}</div>
          <div className="text-[10px] text-[var(--ivory-mute)]">ms</div>
        </GlassCard>
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] flex items-center justify-center gap-1"><Wind size={10} /> Resp rate</div>
          <div className="font-display gold-text text-2xl mt-1">{latest.respiratory_rate?.toFixed(1)}</div>
          <div className="text-[10px] text-[var(--ivory-mute)]">br/min</div>
        </GlassCard>
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Interruptions</div>
          <div className="font-display gold-text text-2xl mt-1">{latest.interruptions ?? 0}</div>
          <div className="text-[10px] text-[var(--ivory-mute)]">wake-ups</div>
        </GlassCard>
      </div>

      {insights.length > 0 && (
        <div>
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3 mt-2">Insights</div>
          <div className="flex flex-col gap-2">
            {insights.map((ins, i) => <InsightCard key={i} insight={ins} idx={i} />)}
          </div>
        </div>
      )}
    </div>
  );
}

function ReportView({ report }) {
  if (!report || report.sessions?.length === 0) {
    return <GlassCard className="text-center"><Moon size={28} className="mx-auto text-[var(--gold-300)]" /><div className="mt-3 text-[var(--ivory-dim)]">Not enough data yet.</div></GlassCard>;
  }
  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="flex items-center gap-5">
        <RingProgress value={report.avg_score} size={110} stroke={7} label="Avg Score" suffix="" />
        <div className="flex-1">
          <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">Avg duration</div>
          <div className="font-display gold-text text-3xl font-light mt-1">{formatMinutesAsHM(report.avg_total_minutes)}</div>
          <div className="text-xs text-[var(--ivory-mute)] mt-1">across {report.sessions.length} nights</div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-3 gap-3">
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg Deep</div>
          <div className="font-display gold-text text-2xl mt-1">{formatMinutesAsHM(report.avg_deep_minutes)}</div>
        </GlassCard>
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg REM</div>
          <div className="font-display gold-text text-2xl mt-1">{formatMinutesAsHM(report.avg_rem_minutes)}</div>
        </GlassCard>
        <GlassCard className="text-center py-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Avg HRV</div>
          <div className="font-display gold-text text-2xl mt-1">{report.avg_hrv_ms}<span className="text-xs text-[var(--ivory-mute)]"> ms</span></div>
        </GlassCard>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {report.best_night && (
          <GlassCard>
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--gold-300)]">Best night</div>
            <div className="font-display gold-text text-3xl mt-1">{report.best_night.sleep_score}</div>
            <div className="text-[11px] text-[var(--ivory-mute)] mt-1">{new Date(report.best_night.start_time).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
            <div className="text-[11px] text-[var(--ivory-mute)]">{formatMinutesAsHM(report.best_night.total_minutes)}</div>
          </GlassCard>
        )}
        {report.worst_night && (
          <GlassCard>
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--rose)]">Worst night</div>
            <div className="font-display gold-text text-3xl mt-1">{report.worst_night.sleep_score}</div>
            <div className="text-[11px] text-[var(--ivory-mute)] mt-1">{new Date(report.worst_night.start_time).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}</div>
            <div className="text-[11px] text-[var(--ivory-mute)]">{formatMinutesAsHM(report.worst_night.total_minutes)}</div>
          </GlassCard>
        )}
      </div>

      <GlassCard>
        <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Nightly trend</div>
        <div className="flex items-end gap-1.5 h-28">
          {[...report.sessions].reverse().map((s, i) => {
            const pct = Math.min(100, (s.total_minutes / 600) * 100);
            return (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <div className="text-[9px] text-[var(--ivory-mute)]">{s.sleep_score}</div>
                <div className="w-full rounded-t-md" style={{ height: `${pct}%`, background: 'linear-gradient(180deg, rgba(232,204,171,0.45), rgba(184,138,82,0.15))', border: '1px solid rgba(201,163,106,0.25)' }} />
                <div className="text-[9px] text-[var(--ivory-mute)]">{new Date(s.start_time).toLocaleDateString('en', { weekday: 'narrow' })}</div>
              </div>
            );
          })}
        </div>
      </GlassCard>

      {report.insights?.length > 0 && (
        <div>
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Insights</div>
          <div className="flex flex-col gap-2">
            {report.insights.map((ins, i) => <InsightCard key={i} insight={ins} idx={i} />)}
          </div>
        </div>
      )}
    </div>
  );
}

export function Sleep() {
  const [period, setPeriod] = useState('daily');
  const [latest, setLatest] = useState(null);
  const [insights, setInsights] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        if (period === 'daily') {
          const [lt, ins] = await Promise.allSettled([deviceService.sleepLatest(), deviceService.sleepInsights()]);
          if (mounted) {
            setLatest(lt.status === 'fulfilled' ? lt.value : null);
            setInsights(ins.status === 'fulfilled' ? ins.value.insights || [] : []);
          }
        } else {
          const r = await deviceService.sleepReport(period);
          if (mounted) setReport(r);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [period]);

  return (
    <>
      <PageHeader title="Sleep" subtitle={PERIODS.find(p => p.key === period)?.label} />
      <div className="px-5 pb-6">
        <div className="flex justify-center gap-1 mb-4">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              data-testid={`sleep-period-${p.key}`}
              onClick={() => setPeriod(p.key)}
              className={`px-4 py-1.5 rounded-full text-[11px] tracking-[0.22em] uppercase transition-all ${period === p.key ? 'gold-fill text-[#1A1208] font-medium' : 'glass text-[var(--ivory-mute)]'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {loading ? <ScreenLoader /> : (
          <AnimatePresence mode="wait">
            <motion.div key={period} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }}>
              {period === 'daily' ? <DailyView latest={latest} insights={insights} /> : <ReportView report={report} />}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </>
  );
}

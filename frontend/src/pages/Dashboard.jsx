import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Heart, Droplet, Moon, Footprints, Flame, Activity, Thermometer,
  RefreshCw, Battery, BatteryLow, ArrowRight,
} from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { bleAdapter } from '../lib/bleAdapter';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { MetricCard } from '../components/MetricCard';
import { RecoveryRing } from '../components/RecoveryRing';
import { ScreenLoader } from '../components/Loader';
import { BellButton } from '../components/PageHeader';
import { SimBadge } from '../components/SimBadge';
import { ThemeToggle } from '../components/ThemeToggle';
import { formatMinutesAsHM } from '../lib/utils';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const [device, setDevice] = useState(null);
  const [latest, setLatest] = useState(null);
  const [sleep, setSleep] = useState(null);
  const [alerts, setAlerts] = useState({ alerts: [], unread_count: 0 });
  const [steps, setSteps] = useState(0);
  const [calories, setCalories] = useState(0);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const dev = await deviceService.getDevice();
      if (!dev) { navigate('/pair', { replace: true }); return; }
      setDevice(dev);
      const [lt, sl, al, ins] = await Promise.allSettled([
        deviceService.latest(),
        deviceService.sleepLatest(),
        deviceService.alerts(),
        deviceService.insights('daily'),
      ]);
      if (lt.status === 'fulfilled') setLatest(lt.value);
      if (sl.status === 'fulfilled') setSleep(sl.value);
      if (al.status === 'fulfilled') setAlerts(al.value);
      if (ins.status === 'fulfilled') {
        setSteps(ins.value.current.steps_total || 0);
        setCalories(ins.value.current.calories_total || 0);
      }
    } finally { setLoading(false); }
  }, [navigate]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    const id = setInterval(loadAll, 45000);
    return () => clearInterval(id);
  }, [loadAll]);

  const onCheckNow = async () => {
    if (!device?.connected) return;
    setChecking(true);
    try { await deviceService.checkNow(); await loadAll(); }
    catch { /* non-fatal */ }
    finally { setChecking(false); }
  };

  if (loading) return <ScreenLoader />;

  const greet = () => {
    const h = new Date().getHours();
    if (h < 5)  return 'Good night';
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Good night';
  };
  const noteLabel = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Your morning note';
    if (h < 17) return 'Your afternoon note';
    return 'Your evening note';
  };

  const firstName = (user?.name || '').split(' ')[0];
  const stepGoal = user?.daily_step_goal || 8000;
  const stepsPct = Math.min(100, (steps / stepGoal) * 100);
  const lowBattery = (device?.battery_level ?? 100) < 10;
  const isSim = bleAdapter.platform === 'simulation';

  // Short, dynamic insight line for the bottom note card.
  const insightLine = (() => {
    const recov = latest?.recovery;
    if (recov == null) return 'Your wellness snapshot is still warming up — pair your ring to see your rhythm.';
    if (recov >= 70)  return 'A calm, well-rested day. Your recovery sits above your weekly trend.';
    if (recov >= 50)  return 'Steady pace today. A soft wind-down this evening will sharpen tomorrow.';
    return "Stress ran a little high today. Try five slow breaths before bed — you've earned it.";
  })();

  // Dynamic tagline under the recovery number
  const auraTagline = (() => {
    if (latest == null) return 'Awaiting your first reading.';
    if (theme === 'pearl') return 'Quiet intelligence, all day.';
    return 'Quiet intelligence, through the night.';
  })();

  return (
    <div className="px-5 pt-6 pb-6 relative z-10" data-testid="dashboard">
      {/* ---------- Header (greeting + toggle + bell) ---------- */}
      <div className="flex items-start justify-between">
        <div>
          <div
            className="text-[10px] tracking-[0.34em] uppercase font-mono"
            style={{ color: 'var(--text-mute)' }}
            data-testid="greeting-label"
          >
            {greet()}
          </div>
          <div
            className="font-display text-[34px] font-light leading-none mt-1.5"
            style={{ color: 'var(--text-primary)' }}
            data-testid="user-firstname"
          >
            {firstName || 'Beautiful'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <BellButton unread={alerts.unread_count} onClick={() => navigate('/alerts')} />
        </div>
      </div>

      {/* ---------- LUMIÈRE hero card ---------- */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="mt-5 rounded-[26px] relative overflow-hidden"
        style={{ background: 'var(--surface-hero)', border: '1px solid var(--hairline)' }}
        data-testid="hero-card"
      >
        <div className="px-5 pt-5 pb-5">
          {/* Lumière wordmark + connection status */}
          <div className="flex items-center justify-between">
            <div className="font-display italic text-[16px] tracking-[0.42em] gold-text">
              LUMIÈRE
            </div>
            <div
              className="flex items-center gap-1.5 text-[10px] font-mono tracking-[0.18em] uppercase"
              style={{ color: 'var(--text-secondary)' }}
              data-testid="hero-connection"
            >
              <span
                className="inline-block w-1.5 h-1.5 rounded-full"
                style={{ background: device?.connected ? 'var(--success)' : 'var(--rose)' }}
              />
              {device?.connected ? 'Connected' : 'Disconnected'} · just now
            </div>
          </div>

          {/* Recovery ring */}
          <div className="flex items-center justify-center mt-5">
            <RecoveryRing
              value={latest?.recovery ?? 0}
              size={200}
              label="RECOVERY"
              sub="Calm balance"
            />
          </div>

          {/* Italic tagline */}
          <div
            className="font-display italic text-center mt-4 text-[15px]"
            style={{ color: 'var(--text-secondary)' }}
            data-testid="hero-tagline"
          >
            {auraTagline}
          </div>

          {/* Status strip */}
          <div
            className="flex items-center justify-center gap-5 mt-5 pt-4 border-t"
            style={{ borderColor: 'var(--hairline)' }}
            data-testid="hero-status-strip"
          >
            <div className="flex items-center gap-1.5">
              {lowBattery
                ? <BatteryLow size={13} style={{ color: 'var(--rose)' }} />
                : <Battery size={13} style={{ color: 'var(--text-mute)' }} />}
              <span className="text-[10px] font-mono tracking-[0.18em] uppercase" style={{ color: 'var(--text-secondary)' }}>
                Battery <span style={{ color: 'var(--text-primary)' }}>{device?.battery_level ?? '—'}%</span>
              </span>
            </div>
            <span className="w-px h-3" style={{ background: 'var(--hairline-strong)' }} />
            <div className="text-[10px] font-mono tracking-[0.18em] uppercase" style={{ color: 'var(--text-secondary)' }}>
              Stress <span style={{ color: 'var(--text-primary)' }}>{latest?.stress ?? '—'}</span>
            </div>
            <span className="w-px h-3" style={{ background: 'var(--hairline-strong)' }} />
            <div className="text-[10px] font-mono tracking-[0.18em] uppercase" style={{ color: 'var(--text-secondary)' }}>
              HRV <span style={{ color: 'var(--text-primary)' }}>{latest?.hrv_ms ?? '—'} ms</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ---------- Simulated banner (kept from previous session) ---------- */}
      {isSim && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="mt-3 flex items-start gap-2.5 px-4 py-2.5 rounded-[16px]"
          style={{ background: 'var(--surface-pill)', border: '1px solid var(--hairline)' }}
          data-testid="simulated-banner"
        >
          <SimBadge size="xs" label="Simulated" />
          <div className="text-[10.5px] leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>
            Readings are from the Aurique simulator. They’ll be replaced by real measurements once your ring is paired.
          </div>
        </motion.div>
      )}

      {/* ---------- Take A Reading CTA ---------- */}
      <motion.button
        type="button"
        data-testid="check-now"
        onClick={onCheckNow}
        disabled={!device?.connected || checking}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="btn-gold w-full mt-4 flex items-center justify-center gap-2.5"
      >
        <RefreshCw size={12} className={checking ? 'animate-spin' : ''} />
        {checking ? 'Reading your aura…' : 'Take a Reading'}
      </motion.button>

      {/* ---------- TODAY divider ---------- */}
      <div className="today-divider mt-7" data-testid="today-divider">Today</div>

      {/* ---------- Metric grid (2x4) ---------- */}
      <div className="grid grid-cols-2 gap-2.5 mt-5">
        <MetricCard
          icon={Heart} label="Heart Rate" value={latest?.heart_rate} unit="bpm"
          sub="Resting, steady"
          to="/heart-rate" testId="metric-hr" simulated={isSim}
        />
        <MetricCard
          icon={Droplet} label="SpO₂" value={latest?.spo2} unit="%"
          sub="Within your range"
          to="/spo2" testId="metric-spo2" simulated={isSim}
        />
        <MetricCard
          icon={Moon} label="Sleep"
          value={sleep ? formatMinutesAsHM(sleep.total_minutes).split(' ')[0] : '—'}
          unit={sleep ? 'h' : ''}
          sub={sleep ? `Sleep score ${sleep.sleep_score}` : 'No data yet'}
          to="/sleep" testId="metric-sleep" simulated={isSim}
        />
        <MetricCard
          icon={Footprints} label="Steps"
          value={steps.toLocaleString()} unit={`/ ${stepGoal.toLocaleString()}`}
          sub={`${Math.round(stepsPct)}% of goal`}
          to="/activity" testId="metric-steps" simulated={isSim}
        />
        <MetricCard
          icon={Activity} label="Stress" value={latest?.stress} unit="/ 100"
          sub={latest?.stress != null ? (latest.stress < 40 ? 'Low' : latest.stress < 70 ? 'Moderate' : 'Elevated') : '—'}
          to="/stress" testId="metric-stress" simulated={isSim}
        />
        <MetricCard
          icon={Thermometer} label="Skin Temp"
          value={latest ? latest.skin_temperature_c?.toFixed(1) : '—'} unit="°C"
          sub="Close to baseline"
          to="/temperature" testId="metric-temp" simulated={isSim}
        />
        <MetricCard
          icon={Flame} label="Calories" value={Math.round(calories)} unit="kcal"
          sub="Active today"
          to="/activity" testId="metric-calories" simulated={isSim}
        />
        <MetricCard
          icon={Activity} label="HRV" value={latest?.hrv_ms ?? '—'} unit="ms"
          sub="Recovery signal"
          to="/hrv" testId="metric-hrv" simulated={isSim}
        />
      </div>

      {/* ---------- Evening / morning note card ---------- */}
      <motion.div
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="mt-6 rounded-[22px] px-5 py-5"
        style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}
        data-testid="note-card"
      >
        <div
          className="text-[10px] tracking-[0.28em] uppercase font-mono"
          style={{ color: 'var(--text-mute)' }}
        >
          {noteLabel()}
        </div>
        <p
          className="font-display mt-3 text-[16px] leading-relaxed"
          style={{ color: 'var(--text-primary)' }}
          data-testid="note-body"
        >
          {insightLine}
        </p>
        <button
          type="button"
          onClick={() => navigate('/insights')}
          data-testid="open-insights"
          className="mt-4 inline-flex items-center gap-2 text-[11px] font-mono tracking-[0.22em] uppercase"
          style={{ color: 'var(--text-secondary)' }}
        >
          View insights
          <ArrowRight size={12} />
        </button>
      </motion.div>

      {/* ---------- Disclaimer ---------- */}
      <div
        className="mt-5 text-center text-[10px] tracking-[0.12em]"
        style={{ color: 'var(--text-mute)' }}
        data-testid="disclaimer"
      >
        Wellness insights. Not a medical device.
      </div>
    </div>
  );
}

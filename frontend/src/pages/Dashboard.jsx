import React, { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Heart, Droplet, Moon, Footprints, Flame, Activity, Thermometer, RefreshCw, Battery, BatteryLow, Bluetooth, BluetoothOff } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { bleAdapter } from '../lib/bleAdapter';
import { useAuth } from '../lib/auth';
import { GlassCard } from '../components/GlassCard';
import { MetricCard } from '../components/MetricCard';
import { RingProgress } from '../components/RingProgress';
import { ScreenLoader } from '../components/Loader';
import { BellButton } from '../components/PageHeader';
import { SimBadge } from '../components/SimBadge';
import { formatTimeAgo, formatMinutesAsHM } from '../lib/utils';

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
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
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    const id = setInterval(loadAll, 45000);
    return () => clearInterval(id);
  }, [loadAll]);

  const onCheckNow = async () => {
    if (!device?.connected) return;
    setChecking(true);
    try {
      await deviceService.checkNow();
      await loadAll();
    } catch {} finally { setChecking(false); }
  };

  if (loading) return <ScreenLoader />;

  const greet = () => {
    const h = new Date().getHours();
    if (h < 5) return 'Good night';
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Sweet evening';
  };

  const firstName = (user?.name || '').split(' ')[0];
  const stepGoal = user?.daily_step_goal || 8000;
  const stepsPct = Math.min(100, (steps / stepGoal) * 100);
  const lowBattery = (device?.battery_level ?? 100) < 10;
  const isSim = bleAdapter.platform === 'simulation';

  return (
    <div className="px-5 pt-8 pb-6 relative z-10" data-testid="dashboard">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] tracking-[0.28em] uppercase text-[var(--ivory-mute)]">{greet()}</div>
          <div className="font-display text-3xl gold-text font-light mt-1">{firstName || 'Beautiful'}</div>
        </div>
        <BellButton unread={alerts.unread_count} onClick={() => navigate('/alerts')} />
      </div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
        <GlassCard className="flex items-center gap-4" onClick={() => navigate('/device')}>
          <div className="relative">
            <RingProgress value={device?.battery_level ?? 0} size={70} stroke={5} label={null} suffix="" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              {device?.connected ? <Bluetooth size={12} className="text-[var(--gold-300)]" /> : <BluetoothOff size={12} className="text-[var(--rose)]" />}
              <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">{device?.connected ? 'Connected' : 'Disconnected'}</div>
            </div>
            <div className="text-[var(--ivory)] font-medium truncate mt-1">{device?.name}</div>
            <div className="flex items-center gap-3 mt-0.5 text-[11px] text-[var(--ivory-mute)]">
              <span className="flex items-center gap-1">
                {lowBattery ? <BatteryLow size={12} className="text-[var(--rose)]" /> : <Battery size={12} />}
                {device?.battery_level}%
              </span>
              <span>·</span>
              <span>{formatTimeAgo(device?.last_sync_at)}</span>
            </div>
          </div>
        </GlassCard>
      </motion.div>

      {device && !device.connected && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3">
          <GlassCard className="flex items-center justify-between">
            <div className="text-sm text-[var(--ivory-dim)]">Your device is out of range.</div>
            <button data-testid="reconnect-btn" className="btn-ghost py-2 px-4 text-xs" onClick={async () => { await deviceService.reconnect(); loadAll(); }}>Reconnect</button>
          </GlassCard>
        </motion.div>
      )}

      {bleAdapter.platform === 'simulation' && (
        <motion.div
          data-testid="simulated-banner"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="mt-3"
        >
          <GlassCard className="flex items-start gap-3 py-2.5">
            <SimBadge size="sm" label="Simulated" />
            <div className="text-[11px] leading-relaxed text-[var(--ivory-mute)] flex-1">
              These readings come from the Aurique simulator, not a physical ring. Real measurements will replace them once your ring is paired over BLE.
            </div>
          </GlassCard>
        </motion.div>
      )}

      <motion.button
        data-testid="check-now"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        onClick={onCheckNow}
        disabled={!device?.connected || checking}
        className="btn-gold w-full mt-4 flex items-center justify-center gap-2"
      >
        <RefreshCw size={16} className={checking ? 'animate-spin' : ''} />
        {checking ? 'Reading your aura…' : 'Check Now'}
      </motion.button>

      <div className="grid grid-cols-2 gap-3 mt-5">
        <MetricCard icon={Heart} label="Heart Rate" value={latest?.heart_rate} unit="bpm" to="/heart-rate" testId="metric-hr" simulated={isSim} />
        <MetricCard icon={Droplet} label="SpO₂" value={latest?.spo2} unit="%" to="/spo2" testId="metric-spo2" simulated={isSim} />
        <MetricCard icon={Moon} label="Sleep" value={sleep ? formatMinutesAsHM(sleep.total_minutes).split(' ')[0] : '\u2014'} unit={sleep ? 'h' : ''} sub={sleep ? `Score ${sleep.sleep_score}` : 'No data yet'} to="/sleep" testId="metric-sleep" simulated={isSim} />
        <MetricCard icon={Footprints} label="Steps" value={steps} unit={`/ ${stepGoal}`} sub={`${Math.round(stepsPct)}% of goal`} to="/activity" testId="metric-steps" simulated={isSim} />
        <MetricCard icon={Activity} label="Stress" value={latest?.stress} unit="/100" to="/stress" testId="metric-stress" simulated={isSim} />
        <MetricCard icon={Thermometer} label="Skin Temp" value={latest ? latest.skin_temperature_c?.toFixed(1) : '—'} unit="°C" to="/temperature" testId="metric-temp" simulated={isSim} />
      </div>

      <div className="grid grid-cols-2 gap-3 mt-3">
        <MetricCard icon={Flame} label="Calories" value={Math.round(calories)} unit="kcal" to="/activity" testId="metric-calories" simulated={isSim} />
        <MetricCard icon={Activity} label="HRV" value={latest?.hrv_ms ?? '—'} unit="ms" sub="Recovery signal" to="/hrv" testId="metric-hrv" simulated={isSim} />
      </div>
      <div className="grid grid-cols-1 gap-3 mt-3">
        <MetricCard icon={Activity} label="Recovery" value={latest?.recovery} unit="/100" sub={`Stress ${latest?.stress ?? '—'} · Calm balance`} to="/stress" testId="metric-recovery" simulated={isSim} />
      </div>

      <div className="mt-6">
        <button data-testid="open-insights" className="btn-ghost w-full" onClick={() => navigate('/insights')}>View insights</button>
      </div>
    </div>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Battery, BatteryLow, Bluetooth, BluetoothOff, RefreshCw, Download, Trash2, Settings as SettingsIcon, ChevronRight, AlertTriangle, Radio } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { RingProgress } from '../components/RingProgress';
import { ScreenLoader } from '../components/Loader';
import { formatTimeAgo } from '../lib/utils';

const INTERVALS = [5, 15, 30, 60];

export function Device() {
  const navigate = useNavigate();
  const [device, setDevice] = useState(null);
  const [fw, setFw] = useState({ in_progress: false, progress: 0 });
  const [fwInfo, setFwInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);

  const refresh = useCallback(async () => {
    const d = await deviceService.getDevice();
    setDevice(d);
    if (d) {
      const [status, info] = await Promise.allSettled([
        deviceService.firmwareStatus(),
        deviceService.firmwareInfo(),
      ]);
      if (status.status === 'fulfilled') setFw(status.value);
      if (info.status === 'fulfilled') setFwInfo(info.value);
    }
    setLoading(false);
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  // Poll firmware progress when in progress
  useEffect(() => {
    if (!fw.in_progress) return;
    const id = setInterval(async () => {
      const status = await deviceService.firmwareStatus();
      setFw(status);
      if (!status.in_progress) {
        const d = await deviceService.getDevice();
        setDevice(d);
      }
    }, 1500);
    return () => clearInterval(id);
  }, [fw.in_progress]);

  if (loading) return <ScreenLoader />;
  if (!device) {
    return (
      <>
        <PageHeader title="Device" back={false} />
        <div className="px-5">
          <GlassCard className="text-center">
            <BluetoothOff size={32} className="mx-auto text-[var(--gold-300)]" />
            <div className="mt-3 text-[var(--ivory-dim)]">No device paired yet.</div>
            <button data-testid="pair-device-cta" className="btn-gold mt-4" onClick={() => navigate('/pair')}>Pair a device</button>
          </GlassCard>
        </div>
      </>
    );
  }

  const lowBattery = device.battery_level < 10;
  const updateAvailable = device.firmware_version !== device.latest_firmware;

  const setInterval_ = async (min) => {
    const updated = await deviceService.updateSettings({ measurement_interval_minutes: min });
    setDevice(updated);
  };
  const toggle = async (key, value) => {
    const updated = await deviceService.updateSettings({ [key]: value });
    setDevice(updated);
  };

  const startUpdate = async () => {
    const r = await deviceService.firmwareUpdate();
    setFw(r);
  };

  const reset = async () => {
    await deviceService.reset();
    navigate('/pair', { replace: true });
  };

  return (
    <>
      <PageHeader title="Device" subtitle={device.model} back={false} />
      <div className="px-5 pb-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="flex items-center gap-5">
            <RingProgress value={device.battery_level} size={120} stroke={8} label="Battery" suffix="%" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {device.connected ? <Bluetooth size={12} className="text-[var(--gold-300)]" /> : <BluetoothOff size={12} className="text-[var(--rose)]" />}
                <span className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">{device.connected ? 'Connected' : 'Disconnected'}</span>
              </div>
              <div className="text-[var(--ivory)] font-medium mt-1 truncate">{device.name}</div>
              <div className="text-[11px] text-[var(--ivory-mute)] mt-0.5 tracking-wide">
                {device.color} · Signal {device.signal_strength} dBm
              </div>
              <div className="text-[11px] text-[var(--ivory-mute)] mt-0.5">Synced {formatTimeAgo(device.last_sync_at)}</div>
              {!device.connected && (
                <button data-testid="reconnect-btn-device" className="btn-ghost mt-3 py-2 px-4 text-xs" onClick={async () => { await deviceService.reconnect(); refresh(); }}>Reconnect</button>
              )}
            </div>
          </GlassCard>
        </motion.div>

        {lowBattery && (
          <GlassCard className="mt-3 flex items-center gap-3">
            <BatteryLow size={20} className="text-[var(--rose)]" />
            <div className="text-sm text-[var(--ivory-dim)]">Low battery. Charge your device soon.</div>
          </GlassCard>
        )}

        {/* Firmware */}
        <GlassCard className="mt-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Firmware</div>
              <div className="text-[var(--ivory)] mt-1">v{device.firmware_version}{updateAvailable && <span className="text-[var(--gold-300)] text-xs ml-2">→ v{device.latest_firmware} available</span>}</div>
              {fwInfo && updateAvailable && (
                <div className="text-[11px] text-[var(--ivory-mute)] mt-1">{(fwInfo.size_bytes / 1024 / 1024).toFixed(2)} MB download</div>
              )}
            </div>
            {!fw.in_progress && updateAvailable && (
              <button data-testid="firmware-update-btn" className="btn-ghost py-2 px-4 text-xs flex items-center gap-2" onClick={startUpdate}>
                <Download size={14} /> Update
              </button>
            )}
          </div>
          {fwInfo && updateAvailable && (
            <>
              <button data-testid="changelog-toggle" onClick={() => setShowChangelog(!showChangelog)} className="text-[11px] text-[var(--gold-300)] mt-2 tracking-wider">
                {showChangelog ? 'Hide changelog' : "What's new?"}
              </button>
              {showChangelog && (
                <div className="mt-2 p-3 rounded-lg bg-[rgba(248,243,236,0.03)] border border-[var(--hairline)] text-[11px] text-[var(--ivory-dim)] whitespace-pre-line leading-relaxed">
                  {fwInfo.changelog}
                </div>
              )}
            </>
          )}
          {fw.in_progress && (
            <div className="mt-3">
              <div className="flex items-center justify-between text-[11px] text-[var(--ivory-mute)]">
                <span>Installing v{fw.target_version}</span>
                <span data-testid="firmware-progress">{fw.progress}%</span>
              </div>
              <div className="h-1.5 mt-2 rounded-full bg-[rgba(248,243,236,0.06)] overflow-hidden">
                <div className="h-full gold-fill transition-all" style={{ width: `${fw.progress}%` }} />
              </div>
            </div>
          )}
        </GlassCard>

        {/* Measurement interval */}
        <GlassCard className="mt-4">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Measurement interval</div>
          <div className="flex gap-2 mt-3">
            {INTERVALS.map((m) => (
              <button
                key={m}
                data-testid={`interval-${m}`}
                onClick={() => setInterval_(m)}
                className={`flex-1 py-2 rounded-xl text-xs tracking-wider transition-all ${device.settings.measurement_interval_minutes === m ? 'gold-fill text-[#1A1208] font-medium' : 'glass text-[var(--ivory-mute)]'}`}
              >
                {m} min
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Notification toggles */}
        <GlassCard className="mt-4">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Notifications</div>
          {[
            { k: 'notifications_enabled', label: 'All notifications' },
            { k: 'low_battery_alerts', label: 'Low battery alerts' },
            { k: 'abnormal_readings_alerts', label: 'Abnormal readings' },
            { k: 'auto_sleep_detection', label: 'Auto sleep detection' },
          ].map(({ k, label }) => (
            <div key={k} className="flex items-center justify-between py-2">
              <span className="text-sm text-[var(--ivory-dim)]">{label}</span>
              <button
                data-testid={`toggle-${k}`}
                onClick={() => toggle(k, !device.settings[k])}
                className={`w-11 h-6 rounded-full relative transition-colors ${device.settings[k] ? 'gold-fill' : 'bg-[rgba(248,243,236,0.1)]'}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${device.settings[k] ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </div>
          ))}
        </GlassCard>

        {/* Danger zone */}
        <GlassCard className="mt-4">
          <button data-testid="open-ble-test" onClick={() => navigate('/ble-test')} className="w-full flex items-center justify-between py-2 group">
            <span className="flex items-center gap-2 text-sm text-[var(--ivory-dim)]"><Radio size={16} /> BLE diagnostics</span>
            <ChevronRight size={16} className="text-[var(--ivory-mute)]" />
          </button>
        </GlassCard>

        {/* Danger zone */}
        <GlassCard className="mt-4">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--rose)] mb-3 flex items-center gap-1.5"><AlertTriangle size={12} /> Danger zone</div>
          {!confirmReset ? (
            <button data-testid="reset-device-btn" onClick={() => setConfirmReset(true)} className="w-full flex items-center justify-between py-2 group">
              <span className="flex items-center gap-2 text-sm text-[var(--ivory-dim)]"><Trash2 size={16} /> Factory reset & unpair</span>
              <ChevronRight size={16} className="text-[var(--ivory-mute)]" />
            </button>
          ) : (
            <div className="flex flex-col gap-2">
              <div className="text-sm text-[var(--ivory-dim)]">This will erase all device data and unpair it. Continue?</div>
              <div className="flex gap-2 mt-2">
                <button className="btn-ghost flex-1 py-2 text-xs" onClick={() => setConfirmReset(false)}>Cancel</button>
                <button data-testid="reset-confirm-btn" className="flex-1 py-2 rounded-full bg-[var(--rose)] text-[#1A1208] text-xs font-medium" onClick={reset}>Reset</button>
              </div>
            </div>
          )}
        </GlassCard>
      </div>
    </>
  );
}

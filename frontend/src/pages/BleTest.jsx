/**
 * BLE Diagnostic Screen — /ble-test
 *
 * Exercises the raw BLE layer (Capacitor native or Web Bluetooth) without
 * touching the backend. Use this to verify hardware connectivity before
 * relying on the simulated pairing flow.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Bluetooth, BluetoothSearching, BluetoothConnected, BluetoothOff, Heart, Battery, Cpu, Radio, Trash2, Power, AlertCircle, CheckCircle2, Hash, Copy } from 'lucide-react';
import { bleAdapter } from '../lib/bleAdapter';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { SimBadge } from '../components/SimBadge';

function fmtTime() {
  const d = new Date();
  return d.toLocaleTimeString([], { hour12: false }) + '.' + String(d.getMilliseconds()).padStart(3, '0');
}

const LEVEL_COLOR = {
  info: 'text-[var(--ivory-dim)]',
  ok: 'text-[var(--success)]',
  warn: 'text-[var(--rose)]',
  err: 'text-[var(--rose)]',
  cmd: 'text-[var(--gold-300)]',
};

export function BleTest() {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeDevice, setActiveDevice] = useState(null); // raw device object for webBLE
  const [connected, setConnected] = useState(false);
  const [battery, setBattery] = useState(null);
  const [hr, setHr] = useState(null);
  const [firmware, setFirmware] = useState(null);
  const [manufacturer, setManufacturer] = useState(null);
  const [lastRecord, setLastRecord] = useState(null);
  const [packetCount, setPacketCount] = useState(0);
  const [log, setLog] = useState([]);
  const unsubscribeRef = useRef(null);
  const logScrollerRef = useRef(null);

  const append = (level, msg) => {
    setLog((cur) => [...cur, { t: fmtTime(), level, msg }].slice(-200));
  };

  useEffect(() => {
    append('info', `Adapter: ${bleAdapter.label}`);
    if (!bleAdapter.available) {
      append('warn', 'No BLE stack available on this platform. Open this page on Chrome/Android or inside the native iOS/Android shell.');
    }
    return () => {
      if (unsubscribeRef.current) {
        try { unsubscribeRef.current(); } catch {}
      }
      if (activeId) bleAdapter.disconnect(activeId).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (logScrollerRef.current) {
      logScrollerRef.current.scrollTop = logScrollerRef.current.scrollHeight;
    }
  }, [log]);

  const doScan = async () => {
    if (!bleAdapter.available) {
      append('err', 'No BLE stack available.');
      return;
    }
    setScanning(true);
    setDevices([]);
    append('cmd', 'requestLEScan() …');
    try {
      await bleAdapter.requestPermissions();
      const found = await bleAdapter.scan(6000);
      setDevices(found);
      if (found.length === 0) {
        append('warn', 'Scan returned 0 devices.');
      } else {
        append('ok', `Discovered ${found.length} device(s):`);
        found.forEach((d) => append('info', `  • ${d.name} (${d.id})  ${d.rssi != null ? d.rssi + ' dBm' : ''}`));
      }
    } catch (e) {
      append('err', `Scan failed: ${e?.message || e}`);
    } finally {
      setScanning(false);
    }
  };

  const doConnect = async (device) => {
    setBusy(true);
    append('cmd', `connect(${device.id}) …`);
    try {
      const arg = device._device || device.id;
      const res = await bleAdapter.connect(arg);
      setActiveId(device.id);
      setActiveDevice(device);
      setConnected(true);
      append('ok', `Connected: ${res?.name || device.name}`);
    } catch (e) {
      append('err', `Connect failed: ${e?.message || e}`);
      setConnected(false);
    } finally {
      setBusy(false);
    }
  };

  const doDisconnect = async () => {
    if (!activeId) return;
    setBusy(true);
    if (unsubscribeRef.current) {
      try { await unsubscribeRef.current(); } catch {}
      unsubscribeRef.current = null;
    }
    append('cmd', `disconnect(${activeId}) …`);
    try {
      await bleAdapter.disconnect(activeId);
      append('ok', 'Disconnected.');
    } catch (e) {
      append('warn', `Disconnect: ${e?.message || e}`);
    } finally {
      setConnected(false);
      setActiveId(null);
      setActiveDevice(null);
      setBattery(null);
      setHr(null);
      setFirmware(null);
      setManufacturer(null);
      setLastRecord(null);
      setPacketCount(0);
      setBusy(false);
    }
  };

  const doReadBattery = async () => {
    if (!activeId) return;
    setBusy(true);
    append('cmd', 'read battery (180F / 2A19) …');
    try {
      const v = await bleAdapter.readBattery(activeId);
      setBattery(v);
      append(v != null ? 'ok' : 'warn', v != null ? `Battery: ${v}%` : 'Battery characteristic not available');
    } catch (e) {
      append('err', `Battery read failed: ${e?.message || e}`);
    } finally { setBusy(false); }
  };

  const doReadHR = async () => {
    if (!activeId) return;
    setBusy(true);
    append('cmd', 'read heart rate (180D / 2A37) …');
    try {
      const v = await bleAdapter.readHeartRate(activeId);
      setHr(v);
      append(v != null ? 'ok' : 'warn', v != null ? `Heart rate: ${v} bpm` : 'No HR notification within 5s');
    } catch (e) {
      append('err', `HR read failed: ${e?.message || e}`);
    } finally { setBusy(false); }
  };

  const doReadFirmware = async () => {
    if (!activeId) return;
    setBusy(true);
    append('cmd', 'read firmware version (180A / 2A26) …');
    try {
      const v = await bleAdapter.readFirmwareVersion(activeId);
      setFirmware(v);
      append(v ? 'ok' : 'warn', v ? `Firmware: ${v}` : 'Firmware characteristic not exposed');
    } catch (e) {
      append('err', `Firmware read failed: ${e?.message || e}`);
    } finally { setBusy(false); }
  };

  const doSubscribe = async () => {
    if (!activeId) return;
    if (unsubscribeRef.current) {
      append('cmd', 'unsubscribe()');
      try { await unsubscribeRef.current(); } catch {}
      unsubscribeRef.current = null;
      append('ok', 'Notifications stopped.');
      return;
    }
    setBusy(true);
    append('cmd', 'subscribe to TX characteristic …');
    try {
      const off = await bleAdapter.subscribe(activeId, (frame) => {
        setPacketCount((c) => c + 1);
        if (frame.kind === 'history' && frame.record) {
          setLastRecord(frame.record);
          const r = frame.record;
          append('ok', `← history #${r.indexNumber}/${r.totalNumber}  hr=${r.heartRate ?? '–'} spo2=${r.bloodOxygen ?? '–'} hrv=${r.heartRateVariability ?? '–'} steps=${r.stepCount}`);
        } else {
          append('info', `← ${frame.hex || ''}`);
        }
      });
      if (off) {
        unsubscribeRef.current = off;
        append('ok', 'Subscribed to notifications.');
      } else {
        append('warn', 'Could not start notifications (characteristic missing?)');
      }
    } catch (e) {
      append('err', `Subscribe failed: ${e?.message || e}`);
    } finally { setBusy(false); }
  };

  const doReadManufacturer = async () => {
    if (!activeId) return;
    setBusy(true);
    append('cmd', 'read manufacturer (180A / 2A29) …');
    try {
      const v = await bleAdapter.readManufacturer(activeId);
      setManufacturer(v);
      append(v ? 'ok' : 'warn', v ? `Manufacturer: ${v}` : 'Manufacturer characteristic not exposed');
    } catch (e) {
      append('err', `Manufacturer read failed: ${e?.message || e}`);
    } finally { setBusy(false); }
  };

  const copyText = (text, label) => {
    try {
      if (navigator?.clipboard?.writeText) navigator.clipboard.writeText(text);
      append('ok', `Copied ${label}`);
    } catch {
      append('warn', 'Clipboard not available');
    }
  };

  const clearLog = () => setLog([]);

  const platformChip = (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] tracking-[0.2em] uppercase ${bleAdapter.available ? 'gold-fill-soft border border-[var(--hairline-strong)] text-[var(--gold-300)]' : 'border border-[var(--rose)] text-[var(--rose)]'}`}>
      {bleAdapter.available ? <Bluetooth size={11} /> : <BluetoothOff size={11} />}
      {bleAdapter.label}
      {bleAdapter.platform === 'simulation' && <SimBadge size="xs" label="SIM" className="ml-1" />}
    </span>
  );

  return (
    <>
      <PageHeader title="BLE Test Console" subtitle="Diagnostics" />
      <div className="px-5 pb-6 flex flex-col gap-4" data-testid="ble-test">
        <GlassCard>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Active transport</div>
              <div className="mt-2">{platformChip}</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Status</div>
              <div className={`mt-1 flex items-center gap-1.5 justify-end ${connected ? 'text-[var(--success)]' : 'text-[var(--ivory-mute)]'}`}>
                {connected ? <BluetoothConnected size={14} /> : <Bluetooth size={14} />}
                <span className="text-sm">{connected ? 'Connected' : 'Idle'}</span>
              </div>
            </div>
          </div>
          {bleAdapter.platform === 'web-bluetooth' && (
            <div className="mt-3 text-[11px] text-[var(--ivory-mute)] leading-relaxed">
              Web Bluetooth shows a system chooser when you tap Scan — pick your device there. iOS Safari is not supported.
            </div>
          )}
          {bleAdapter.platform === 'simulation' && (
            <div className="mt-3 text-[11px] text-[var(--rose)] leading-relaxed flex items-start gap-2">
              <AlertCircle size={14} className="mt-0.5 shrink-0" /> No real BLE on this platform. Install the iOS/Android build or open this page in Chrome on Android to see real hardware.
            </div>
          )}
        </GlassCard>

        {/* GATT registry */}
        <GlassCard>
          <div className="flex items-center justify-between mb-3">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] flex items-center gap-1.5">
              <Hash size={11} className="text-[var(--gold-300)]" /> BraveChip GATT registry
            </div>
            <span className="text-[9.5px] text-[var(--ivory-mute)] tracking-wider uppercase">ChipletRing-APPSDK</span>
          </div>
          <div className="flex flex-col gap-1.5" data-testid="ble-uuid-registry">
            {[
              { label: 'Primary Service', uuid: bleAdapter.uuids.primaryService, tag: 'service' },
              { label: 'Write (TX → ring)', uuid: bleAdapter.uuids.primaryWrite, tag: 'write' },
              { label: 'Notify (RX ← ring)', uuid: bleAdapter.uuids.primaryNotify, tag: 'notify' },
              { label: 'ECG Service', uuid: bleAdapter.uuids.ecgService, tag: 'service' },
              { label: 'OTA Service (AMOTA)', uuid: bleAdapter.uuids.otaService, tag: 'service' },
              { label: 'HR Measurement', uuid: bleAdapter.uuids.hrMeasurement, tag: 'sig' },
              { label: 'Battery Level', uuid: bleAdapter.uuids.batteryLevel, tag: 'sig' },
            ].map((row) => (
              <div
                key={row.uuid}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[rgba(248,243,236,0.03)] border border-[var(--hairline)]"
                data-testid={`uuid-row-${row.tag}`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] text-[var(--ivory-dim)] truncate">{row.label}</div>
                  <div className="text-[10px] font-mono text-[var(--gold-300)] truncate">{row.uuid}</div>
                </div>
                <button
                  onClick={() => copyText(row.uuid, row.label)}
                  className="text-[var(--ivory-mute)] hover:text-[var(--gold-300)] shrink-0 p-1"
                  aria-label={`Copy ${row.label}`}
                >
                  <Copy size={12} />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* Action buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            data-testid="ble-scan"
            onClick={doScan}
            disabled={scanning || !bleAdapter.available}
            className="btn-gold flex items-center justify-center gap-2 py-3"
          >
            <BluetoothSearching size={16} className={scanning ? 'animate-pulse' : ''} />
            {scanning ? 'Scanning…' : 'Scan'}
          </button>
          <button
            data-testid="ble-disconnect"
            onClick={doDisconnect}
            disabled={!connected || busy}
            className="btn-ghost flex items-center justify-center gap-2 py-3"
          >
            <Power size={16} /> Disconnect
          </button>
        </div>

        {/* Found devices */}
        {devices.length > 0 && (
          <GlassCard>
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Found devices</div>
            <div className="flex flex-col gap-2">
              {devices.map((d) => (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, x: -4 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--hairline)] bg-[rgba(248,243,236,0.03)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Radio size={14} className={d._real ? 'text-[var(--gold-300)]' : 'text-[var(--ivory-mute)]'} />
                    <div className="min-w-0">
                      <div className="text-sm text-[var(--ivory)] truncate">{d.name}</div>
                      <div className="text-[10px] text-[var(--ivory-mute)] tracking-wider truncate">{d.id} {d.rssi != null && `· ${d.rssi} dBm`} {!d._real && '· sample'}</div>
                    </div>
                  </div>
                  <button
                    data-testid={`ble-connect-${d.id}`}
                    onClick={() => doConnect(d)}
                    disabled={busy || (activeId === d.id && connected) || !d._real}
                    className="btn-ghost py-1.5 px-3 text-[11px] tracking-wider disabled:opacity-50"
                  >
                    {activeId === d.id && connected ? 'Active' : !d._real ? 'Sample' : 'Connect'}
                  </button>
                </motion.div>
              ))}
            </div>
          </GlassCard>
        )}

        {/* Sensor read buttons */}
        {connected && (
          <GlassCard>
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Sensor reads</div>
            <div className="grid grid-cols-2 gap-2">
              <button data-testid="ble-read-battery" onClick={doReadBattery} disabled={busy} className="btn-ghost py-2 px-2 text-[11px] flex flex-col items-center gap-1">
                <Battery size={16} className="text-[var(--gold-300)]" />
                <span className="text-[10px]">Battery</span>
                <span className="font-display gold-text text-sm">{battery != null ? `${battery}%` : '—'}</span>
              </button>
              <button data-testid="ble-read-hr" onClick={doReadHR} disabled={busy} className="btn-ghost py-2 px-2 text-[11px] flex flex-col items-center gap-1">
                <Heart size={16} className="text-[var(--gold-300)]" />
                <span className="text-[10px]">Heart rate</span>
                <span className="font-display gold-text text-sm">{hr != null ? `${hr} bpm` : '—'}</span>
              </button>
              <button data-testid="ble-read-fw" onClick={doReadFirmware} disabled={busy} className="btn-ghost py-2 px-2 text-[11px] flex flex-col items-center gap-1">
                <Cpu size={16} className="text-[var(--gold-300)]" />
                <span className="text-[10px]">Firmware</span>
                <span className="font-display gold-text text-[11px] break-all leading-tight">{firmware || '—'}</span>
              </button>
              <button data-testid="ble-read-mfg" onClick={doReadManufacturer} disabled={busy} className="btn-ghost py-2 px-2 text-[11px] flex flex-col items-center gap-1">
                <Hash size={16} className="text-[var(--gold-300)]" />
                <span className="text-[10px]">Manufacturer</span>
                <span className="font-display gold-text text-[11px] break-all leading-tight">{manufacturer || '—'}</span>
              </button>
            </div>
            <button
              data-testid="ble-subscribe"
              onClick={doSubscribe}
              disabled={busy}
              className="btn-gold w-full mt-3 py-2.5 text-xs flex items-center justify-center gap-2"
            >
              <Radio size={14} className={unsubscribeRef.current ? 'animate-pulse' : ''} />
              {unsubscribeRef.current ? `Stop notifications (${packetCount} pkts)` : 'Subscribe to notifications'}
            </button>
          </GlassCard>
        )}

        {/* Last parsed history record */}
        {connected && lastRecord && (
          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Last parsed record</div>
              <span className="text-[9.5px] text-[var(--gold-300)] tracking-wider uppercase">#{lastRecord.indexNumber}/{lastRecord.totalNumber}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center" data-testid="ble-last-record">
              {[
                { l: 'HR', v: lastRecord.heartRate, u: 'bpm' },
                { l: 'SpO₂', v: lastRecord.bloodOxygen, u: '%' },
                { l: 'HRV', v: lastRecord.heartRateVariability, u: 'ms' },
                { l: 'Steps', v: lastRecord.stepCount, u: '' },
                { l: 'Skin', v: lastRecord.temperature, u: '°C' },
                { l: 'Stress', v: lastRecord.stressIndex, u: '' },
              ].map((m) => (
                <div key={m.l} className="rounded-lg border border-[var(--hairline)] bg-[rgba(248,243,236,0.03)] py-2">
                  <div className="text-[9px] tracking-wider uppercase text-[var(--ivory-mute)]">{m.l}</div>
                  <div className="font-display gold-text text-sm mt-0.5">{m.v != null && m.v !== 0 ? `${m.v}${m.u}` : '—'}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] text-[var(--ivory-mute)]">
              <div>Sleep: <span className="text-[var(--ivory)]">{lastRecord.sleepStage}</span></div>
              <div>Activity: <span className="text-[var(--ivory)]">{lastRecord.exerciseIntensity}</span></div>
              <div className="col-span-2">Timestamp: <span className="text-[var(--ivory)]">{new Date(lastRecord.timestamp * 1000).toLocaleString()}</span></div>
              {lastRecord.rrIntervals?.length > 0 && (
                <div className="col-span-2">RR intervals ({lastRecord.rrIntervals.length}): <span className="font-mono text-[var(--ivory)]">{lastRecord.rrIntervals.slice(0, 6).join(', ')}{lastRecord.rrIntervals.length > 6 ? '…' : ''}</span></div>
              )}
            </div>
          </GlassCard>
        )}

        {/* Live log */}
        <GlassCard>
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Live log</div>
            <button onClick={clearLog} className="text-[10px] text-[var(--ivory-mute)] flex items-center gap-1 hover:text-[var(--gold-300)]">
              <Trash2 size={11} /> Clear
            </button>
          </div>
          <div
            ref={logScrollerRef}
            data-testid="ble-log"
            className="h-56 overflow-y-auto rounded-lg bg-[rgba(0,0,0,0.35)] border border-[var(--hairline)] p-2 font-mono text-[10.5px] leading-relaxed"
          >
            {log.length === 0 ? (
              <div className="text-[var(--ivory-mute)] text-center py-12">Logs will appear here</div>
            ) : (
              log.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <span className="text-[var(--ivory-mute)] shrink-0">{l.t}</span>
                  <span className={LEVEL_COLOR[l.level] || 'text-[var(--ivory-dim)]'}>{l.msg}</span>
                </div>
              ))
            )}
          </div>
        </GlassCard>

        {/* Help footer */}
        <GlassCard>
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-2 flex items-center gap-1.5">
            <CheckCircle2 size={12} className="text-[var(--gold-300)]" /> Quick checklist
          </div>
          <ol className="text-xs text-[var(--ivory-dim)] leading-relaxed list-decimal list-inside space-y-1">
            <li>Tap <em>Scan</em>. On Web Bluetooth, pick your device in the chooser.</li>
            <li>Tap <em>Connect</em> on the real device row (sample devices are disabled here).</li>
            <li>Read battery / heart rate / firmware to verify GATT.</li>
            <li>Subscribe to see raw notification frames live (hex).</li>
            <li>Tap <em>Disconnect</em> when done.</li>
          </ol>
        </GlassCard>
      </div>
    </>
  );
}

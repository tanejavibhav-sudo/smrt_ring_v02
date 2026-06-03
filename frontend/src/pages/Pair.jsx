import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Bluetooth, CheckCircle2, AlertCircle } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { LogoMark } from '../components/Logo';
import { GlassCard } from '../components/GlassCard';

export function Pair() {
  const [phase, setPhase] = useState('scanning'); // scanning | results | pairing | success | error
  const [devices, setDevices] = useState([]);
  const [paired, setPaired] = useState(null);
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  const startScan = async () => {
    setPhase('scanning'); setErr('');
    try {
      const list = await deviceService.scan();
      await new Promise((r) => setTimeout(r, 1800));
      setDevices(list);
      setPhase('results');
    } catch (e) {
      setErr('Bluetooth scan failed. Please ensure permissions are granted.');
      setPhase('error');
    }
  };

  useEffect(() => { startScan(); }, []);

  const pair = async (d) => {
    setPhase('pairing');
    setErr('');
    try {
      const dev = await deviceService.pair(d.id);
      setPaired(dev);
      setPhase('success');
      setTimeout(() => navigate('/', { replace: true }), 2200);
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Pairing failed');
      setPhase('error');
    }
  };

  return (
    <div className="min-h-screen px-6 pt-10 pb-8 relative z-10 flex flex-col">
      <div className="text-center mb-2">
        <div className="font-display gold-text text-xl tracking-[0.18em]">AURIQUE</div>
        <div className="text-[10px] tracking-[0.28em] uppercase text-[var(--ivory-mute)] mt-1">Pair your device</div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {phase === 'scanning' && (
            <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-8">
              <div className="relative w-56 h-56 flex items-center justify-center">
                <div className="absolute inset-0 rounded-full ripple gold-fill-soft border border-[var(--hairline-strong)]" style={{ animationDelay: '0s' }} />
                <div className="absolute inset-0 rounded-full ripple gold-fill-soft border border-[var(--hairline-strong)]" style={{ animationDelay: '0.8s' }} />
                <div className="absolute inset-0 rounded-full ripple gold-fill-soft border border-[var(--hairline-strong)]" style={{ animationDelay: '1.6s' }} />
                <div className="relative w-28 h-28 rounded-full glass flex items-center justify-center pulse-soft">
                  <LogoMark size={64} />
                </div>
              </div>
              <div className="text-center">
                <div className="font-display text-2xl gold-text">Searching nearby</div>
                <div className="text-[var(--ivory-mute)] text-sm mt-2">Bring your Aurique device closer.</div>
              </div>
            </motion.div>
          )}

          {phase === 'results' && (
            <motion.div key="results" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="w-full max-w-sm">
              <div className="text-center mb-5">
                <div className="font-display text-2xl gold-text">Devices found</div>
                <div className="text-[var(--ivory-mute)] text-sm mt-1">Choose your Aurique companion</div>
              </div>
              <div className="flex flex-col gap-3" data-testid="device-list">
                {devices.map((d) => (
                  <GlassCard key={d.id} className="flex items-center justify-between" onClick={() => pair(d)}>
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full gold-fill-soft border border-[var(--hairline-strong)] flex items-center justify-center">
                        <Bluetooth size={18} className="text-[var(--gold-300)]" />
                      </div>
                      <div>
                        <div className="text-[var(--ivory)] font-medium tracking-wide">{d.name}</div>
                        <div className="text-[10px] uppercase tracking-[0.18em] text-[var(--ivory-mute)] mt-0.5">{d.color} · {d.rssi} dBm</div>
                      </div>
                    </div>
                    <span data-testid={`pair-${d.id}`} className="text-[10px] tracking-[0.22em] uppercase text-[var(--gold-300)]">Pair</span>
                  </GlassCard>
                ))}
              </div>
              <button onClick={startScan} className="btn-ghost w-full mt-4">Scan again</button>
            </motion.div>
          )}

          {phase === 'pairing' && (
            <motion.div key="pairing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-6">
              <div className="w-24 h-24 rounded-full glass flex items-center justify-center pulse-soft">
                <Bluetooth size={36} className="text-[var(--gold-300)]" />
              </div>
              <div className="text-center">
                <div className="font-display text-2xl gold-text">Pairing…</div>
                <div className="text-[var(--ivory-mute)] text-sm mt-2">Establishing secure connection</div>
              </div>
            </motion.div>
          )}

          {phase === 'success' && paired && (
            <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center gap-6 text-center" data-testid="pair-success">
              <div className="w-24 h-24 rounded-full gold-fill flex items-center justify-center">
                <CheckCircle2 size={42} className="text-[#1A1208]" strokeWidth={1.6} />
              </div>
              <div>
                <div className="font-display text-2xl gold-text">Beautifully connected</div>
                <div className="text-[var(--ivory-dim)] mt-1">{paired.name}</div>
              </div>
            </motion.div>
          )}

          {phase === 'error' && (
            <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-5 text-center">
              <div className="w-20 h-20 rounded-full glass flex items-center justify-center">
                <AlertCircle size={28} className="text-[var(--rose)]" />
              </div>
              <div className="font-display text-xl gold-text">{err}</div>
              <button className="btn-gold" onClick={startScan}>Try again</button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

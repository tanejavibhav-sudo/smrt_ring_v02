import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, BatteryLow, BluetoothOff, Heart, Droplet, Sparkles, Download } from 'lucide-react';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { ScreenLoader } from '../components/Loader';
import { formatTimeAgo } from '../lib/utils';

const ICONS = {
  low_battery: BatteryLow,
  disconnected: BluetoothOff,
  abnormal_heart_rate: Heart,
  abnormal_spo2: Droplet,
  firmware_available: Download,
  info: Sparkles,
  reading_failed: Bell,
  goal_reached: Sparkles,
};

const SEVERITY_COLOR = {
  info: 'text-[var(--gold-300)]',
  warning: 'text-[var(--rose)]',
  critical: 'text-[var(--rose)]',
};

export function Alerts() {
  const [data, setData] = useState({ alerts: [], unread_count: 0 });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const r = await deviceService.alerts();
    setData(r);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const markAll = async () => {
    await deviceService.markAllAlertsRead();
    load();
  };

  if (loading) return <ScreenLoader />;

  return (
    <>
      <PageHeader title="Notifications" subtitle={`${data.unread_count} unread`} />
      <div className="px-5 pb-6">
        {data.alerts.length === 0 ? (
          <GlassCard className="text-center">
            <Bell size={32} className="mx-auto text-[var(--gold-300)]" />
            <div className="mt-3 text-[var(--ivory-dim)]">All clear. No new alerts.</div>
          </GlassCard>
        ) : (
          <>
            {data.unread_count > 0 && (
              <button data-testid="mark-all-read" onClick={markAll} className="btn-ghost w-full mb-4 text-xs">Mark all as read</button>
            )}
            <div className="flex flex-col gap-3">
              {data.alerts.map((a, i) => {
                const Icon = ICONS[a.type] || Bell;
                return (
                  <motion.div key={a.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <GlassCard className={`flex items-start gap-3 ${!a.read ? 'border-[var(--hairline-strong)]' : 'opacity-70'}`}>
                      <div className="w-9 h-9 rounded-full gold-fill-soft border border-[var(--hairline)] flex items-center justify-center shrink-0">
                        <Icon size={16} className={SEVERITY_COLOR[a.severity] || 'text-[var(--gold-300)]'} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-[var(--ivory)] text-sm font-medium">{a.title}</div>
                          <div className="text-[10px] text-[var(--ivory-mute)] shrink-0">{formatTimeAgo(a.created_at)}</div>
                        </div>
                        <div className="text-[var(--ivory-dim)] text-xs mt-1 leading-relaxed">{a.message}</div>
                      </div>
                    </GlassCard>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}

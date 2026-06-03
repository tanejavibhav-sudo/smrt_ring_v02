import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Footprints, Flame } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { deviceService } from '../lib/deviceService';
import { useAuth } from '../lib/auth';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';
import { RingProgress } from '../components/RingProgress';
import { ScreenLoader } from '../components/Loader';

export function Activity() {
  const { user } = useAuth();
  const [steps, setSteps] = useState(0);
  const [calories, setCalories] = useState(0);
  const [hourly, setHourly] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [ins, hist, calHist] = await Promise.all([
          deviceService.insights('daily'),
          deviceService.history('steps_delta', 'day'),
          deviceService.history('calories_delta', 'day'),
        ]);
        setSteps(ins.current.steps_total || 0);
        setCalories(ins.current.calories_total || 0);
        // Bucket hourly
        const buckets = Array.from({ length: 24 }, (_, h) => ({ h, steps: 0 }));
        for (const p of hist.points) {
          const hr = new Date(p.t).getHours();
          buckets[hr].steps += p.v || 0;
        }
        setHourly(buckets);
      } finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <ScreenLoader />;

  const goal = user?.daily_step_goal || 8000;
  const pct = Math.min(100, (steps / goal) * 100);

  return (
    <>
      <PageHeader title="Activity" subtitle="Today's movement" />
      <div className="px-5 pb-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="flex items-center gap-5">
            <RingProgress value={pct} size={130} stroke={9} label="Goal" suffix="%" />
            <div className="flex-1">
              <div className="flex items-center gap-1.5">
                <Footprints size={14} className="text-[var(--gold-300)]" />
                <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">Steps</div>
              </div>
              <div className="font-display gold-text text-4xl font-light mt-1">{steps.toLocaleString()}</div>
              <div className="text-xs text-[var(--ivory-mute)] mt-1">of {goal.toLocaleString()} goal</div>
              <div className="hairline my-3" />
              <div className="flex items-center gap-1.5">
                <Flame size={14} className="text-[var(--gold-300)]" />
                <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">Calories</div>
              </div>
              <div className="font-display gold-text text-2xl font-light mt-1">{Math.round(calories)} <span className="text-sm text-[var(--ivory-mute)]">kcal</span></div>
            </div>
          </GlassCard>
        </motion.div>

        <GlassCard className="mt-4 h-56 p-3">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] px-2">Hourly steps</div>
          <ResponsiveContainer width="100%" height="85%">
            <BarChart data={hourly} margin={{ top: 12, right: 4, bottom: 0, left: -28 }}>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E8CCAB" />
                  <stop offset="100%" stopColor="#8B6B3D" />
                </linearGradient>
              </defs>
              <XAxis dataKey="h" tick={{ fill: 'rgba(248,243,236,0.4)', fontSize: 10 }} stroke="rgba(248,243,236,0.1)" />
              <Tooltip cursor={{ fill: 'rgba(232,204,171,0.05)' }} contentStyle={{ background: '#15151E', border: '1px solid rgba(201,163,106,0.3)', borderRadius: 12 }} />
              <Bar dataKey="steps" fill="url(#barGrad)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </GlassCard>
      </div>
    </>
  );
}

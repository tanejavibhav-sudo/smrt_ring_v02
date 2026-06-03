import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { LogOut, User, Mail, Ruler, Weight, Footprints, Moon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';

function Field({ icon: Icon, label, value, onChange, type = 'text', testId }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon size={16} className="text-[var(--gold-300)]" />
      <div className="flex-1">
        <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">{label}</div>
        <input
          data-testid={testId}
          type={type}
          value={value ?? ''}
          onChange={(e) => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
          className="bg-transparent border-none outline-none text-[var(--ivory)] w-full mt-0.5"
        />
      </div>
    </div>
  );
}

export function Profile() {
  const { user, logout, updateProfile } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    height_cm: user?.height_cm || '',
    weight_kg: user?.weight_kg || '',
    daily_step_goal: user?.daily_step_goal || 8000,
    daily_sleep_goal_hours: user?.daily_sleep_goal_hours || 8,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const update = (k, v) => setForm({ ...form, [k]: v });
  const save = async () => {
    setSaving(true); setSaved(false);
    try {
      await updateProfile(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title="Profile" back={false} />
      <div className="px-5 pb-6">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <GlassCard className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full gold-fill flex items-center justify-center">
              <span className="font-display text-2xl text-[#1A1208]">{(user?.name || 'A').charAt(0)}</span>
            </div>
            <div>
              <div className="font-display gold-text text-xl">{user?.name}</div>
              <div className="text-[var(--ivory-mute)] text-xs flex items-center gap-1 mt-1"><Mail size={12} /> {user?.email}</div>
            </div>
          </GlassCard>
        </motion.div>

        <GlassCard className="mt-4 divide-y divide-[var(--hairline)]">
          <Field icon={User} label="Name" value={form.name} onChange={(v) => update('name', v)} testId="profile-name" />
          <Field icon={Ruler} label="Height (cm)" type="number" value={form.height_cm} onChange={(v) => update('height_cm', v)} testId="profile-height" />
          <Field icon={Weight} label="Weight (kg)" type="number" value={form.weight_kg} onChange={(v) => update('weight_kg', v)} testId="profile-weight" />
          <Field icon={Footprints} label="Daily step goal" type="number" value={form.daily_step_goal} onChange={(v) => update('daily_step_goal', v)} testId="profile-step-goal" />
          <Field icon={Moon} label="Sleep goal (hours)" type="number" value={form.daily_sleep_goal_hours} onChange={(v) => update('daily_sleep_goal_hours', v)} testId="profile-sleep-goal" />
        </GlassCard>

        <button data-testid="profile-save" disabled={saving} className="btn-gold w-full mt-4" onClick={save}>
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save changes'}
        </button>

        <button data-testid="logout-btn" className="btn-ghost w-full mt-3 flex items-center justify-center gap-2" onClick={logout}>
          <LogOut size={14} /> Log out
        </button>

        <div className="text-center text-[10px] text-[var(--ivory-mute)] mt-6 tracking-widest">Aurique by Smart Sense · v1.0</div>
      </div>
    </>
  );
}

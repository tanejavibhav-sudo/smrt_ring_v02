import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { LogOut, User, Mail, Ruler, Weight, Footprints, Moon, Heart, Activity, Shield, Download, Trash2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { deviceService } from '../lib/deviceService';
import { GlassCard } from '../components/GlassCard';
import { PageHeader } from '../components/PageHeader';

function Field({ icon: Icon, label, value, onChange, type = 'text', testId, suffix }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <Icon size={16} className="text-[var(--gold-300)]" />
      <div className="flex-1">
        <div className="text-[10px] tracking-[0.22em] uppercase text-[var(--ivory-mute)]">{label}</div>
        <div className="flex items-baseline gap-2">
          <input
            data-testid={testId}
            type={type}
            value={value ?? ''}
            onChange={(e) => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
            className="bg-transparent border-none outline-none text-[var(--ivory)] w-full mt-0.5"
          />
          {suffix && <span className="text-[var(--ivory-mute)] text-xs">{suffix}</span>}
        </div>
      </div>
    </div>
  );
}

export function Profile() {
  const { user, logout, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user?.name || '',
    height_cm: user?.height_cm || '',
    weight_kg: user?.weight_kg || '',
    daily_step_goal: user?.daily_step_goal || 8000,
    daily_sleep_goal_hours: user?.daily_sleep_goal_hours || 8,
    units: user?.units || 'metric',
    hr_zone_rest: user?.hr_zone_rest || 60,
    hr_zone_max: user?.hr_zone_max || 180,
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exporting, setExporting] = useState(false);

  const update = (k, v) => setForm({ ...form, [k]: v });
  const save = async () => {
    setSaving(true); setSaved(false);
    try {
      await updateProfile(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally { setSaving(false); }
  };

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await deviceService.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aurique-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } finally { setExporting(false); }
  };

  const deleteAccount = async () => {
    try {
      await deviceService.deleteAccount();
      logout();
      navigate('/welcome', { replace: true });
    } catch (e) {
      alert(e?.response?.data?.detail || 'Unable to delete account');
      setConfirmDelete(false);
    }
  };

  const heightUnit = form.units === 'imperial' ? 'in' : 'cm';
  const weightUnit = form.units === 'imperial' ? 'lb' : 'kg';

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
          <Field icon={Ruler} label={`Height (${heightUnit})`} type="number" value={form.height_cm} onChange={(v) => update('height_cm', v)} testId="profile-height" />
          <Field icon={Weight} label={`Weight (${weightUnit})`} type="number" value={form.weight_kg} onChange={(v) => update('weight_kg', v)} testId="profile-weight" />
          <Field icon={Footprints} label="Daily step goal" type="number" value={form.daily_step_goal} onChange={(v) => update('daily_step_goal', v)} testId="profile-step-goal" />
          <Field icon={Moon} label="Sleep goal (hours)" type="number" value={form.daily_sleep_goal_hours} onChange={(v) => update('daily_sleep_goal_hours', v)} testId="profile-sleep-goal" />
        </GlassCard>

        {/* Units */}
        <GlassCard className="mt-4">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3">Units</div>
          <div className="flex gap-2">
            {['metric', 'imperial'].map((u) => (
              <button
                key={u}
                data-testid={`units-${u}`}
                onClick={() => update('units', u)}
                className={`flex-1 py-2 rounded-xl text-xs tracking-wider capitalize transition-all ${form.units === u ? 'gold-fill text-[#1A1208] font-medium' : 'glass text-[var(--ivory-mute)]'}`}
              >
                {u}
              </button>
            ))}
          </div>
        </GlassCard>

        {/* Heart rate zones */}
        <GlassCard className="mt-4 divide-y divide-[var(--hairline)]">
          <div className="pb-2 text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] flex items-center gap-1.5">
            <Heart size={12} className="text-[var(--gold-300)]" /> Heart rate zones
          </div>
          <Field icon={Activity} label="Resting HR" type="number" value={form.hr_zone_rest} onChange={(v) => update('hr_zone_rest', v)} testId="hr-zone-rest" suffix="bpm" />
          <Field icon={Activity} label="Max HR" type="number" value={form.hr_zone_max} onChange={(v) => update('hr_zone_max', v)} testId="hr-zone-max" suffix="bpm" />
        </GlassCard>

        <button data-testid="profile-save" disabled={saving} className="btn-gold w-full mt-4" onClick={save}>
          {saving ? 'Saving…' : saved ? 'Saved ✓' : 'Save changes'}
        </button>

        {/* Privacy & data */}
        <GlassCard className="mt-6">
          <div className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)] mb-3 flex items-center gap-1.5">
            <Shield size={12} className="text-[var(--gold-300)]" /> Privacy & your data
          </div>
          <button data-testid="export-data-btn" onClick={exportData} disabled={exporting} className="w-full flex items-center justify-between py-2.5 text-sm text-[var(--ivory-dim)] hover:text-[var(--ivory)]">
            <span className="flex items-center gap-2"><Download size={15} /> Export my data</span>
            <span className="text-[10px] tracking-wider text-[var(--ivory-mute)]">{exporting ? 'Exporting…' : 'JSON'}</span>
          </button>
          <div className="hairline my-1" />
          {!confirmDelete ? (
            <button data-testid="delete-account-btn" onClick={() => setConfirmDelete(true)} className="w-full flex items-center justify-between py-2.5 text-sm text-[var(--rose)]">
              <span className="flex items-center gap-2"><Trash2 size={15} /> Delete my account</span>
              <span className="text-[10px] tracking-wider text-[var(--ivory-mute)]">Permanent</span>
            </button>
          ) : (
            <div className="py-2.5">
              <div className="text-sm text-[var(--ivory-dim)] flex items-start gap-2"><AlertTriangle size={16} className="text-[var(--rose)] shrink-0 mt-0.5" />This will permanently delete your account and all health data. This action cannot be undone.</div>
              <div className="flex gap-2 mt-3">
                <button className="btn-ghost flex-1 py-2 text-xs" onClick={() => setConfirmDelete(false)}>Cancel</button>
                <button data-testid="delete-confirm-btn" className="flex-1 py-2 rounded-full bg-[var(--rose)] text-[#1A1208] text-xs font-medium" onClick={deleteAccount}>Delete forever</button>
              </div>
            </div>
          )}
        </GlassCard>

        <button data-testid="logout-btn" className="btn-ghost w-full mt-4 flex items-center justify-center gap-2" onClick={logout}>
          <LogOut size={14} /> Log out
        </button>

        <div className="text-center text-[10px] text-[var(--ivory-mute)] mt-6 tracking-widest">Aurique by Smart Sense · v1.1</div>
      </div>
    </>
  );
}

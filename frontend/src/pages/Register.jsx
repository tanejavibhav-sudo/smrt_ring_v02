import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';

export function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    if (password.length < 6) { setErr('Password must be at least 6 characters'); return; }
    setBusy(true); setErr('');
    try {
      await register(email, password, name);
      navigate('/pair', { replace: true });
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Registration failed');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen px-6 pt-12 pb-8 relative z-10 flex flex-col">
      <div className="flex flex-col items-center gap-3">
        <LogoMark size={64} />
        <div className="font-display gold-text text-3xl font-light tracking-[0.16em]">AURIQUE</div>
        <p className="text-[var(--ivory-mute)] text-[10px] tracking-[0.24em] uppercase">Create your account</p>
      </div>
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={submit}
        className="mt-8 flex flex-col gap-4"
      >
        <div>
          <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Your name</label>
          <input data-testid="register-name" className="input-luxe mt-2" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aurelia" />
        </div>
        <div>
          <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Email</label>
          <input data-testid="register-email" className="input-luxe mt-2" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Password</label>
          <input data-testid="register-password" className="input-luxe mt-2" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
        </div>
        {err && <div className="text-[var(--rose)] text-sm text-center">{err}</div>}
        <button data-testid="register-submit" disabled={busy} className="btn-gold mt-2">
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </motion.form>
      <div className="mt-6 text-center text-sm text-[var(--ivory-mute)]">
        Already have one? <Link to="/auth/login" className="text-[var(--gold-300)]">Sign in</Link>
      </div>
    </div>
  );
}

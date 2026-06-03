import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';

export function Login() {
  const [email, setEmail] = useState('demo@aurique.com');
  const [password, setPassword] = useState('Aurique123!');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await login(email, password);
      const dest = loc.state?.from?.pathname || '/';
      navigate(dest, { replace: true });
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Unable to sign in');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen px-6 pt-12 pb-8 relative z-10 flex flex-col">
      <div className="flex flex-col items-center gap-3">
        <LogoMark size={64} />
        <div className="font-display gold-text text-3xl font-light tracking-[0.16em]">AURIQUE</div>
        <p className="text-[var(--ivory-mute)] text-sm tracking-[0.16em] uppercase text-[10px]">Welcome back</p>
      </div>
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        onSubmit={submit}
        className="mt-10 flex flex-col gap-4"
      >
        <div>
          <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Email</label>
          <input data-testid="login-email" className="input-luxe mt-2" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Password</label>
          <input data-testid="login-password" className="input-luxe mt-2" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </div>
        {err && <div className="text-[var(--rose)] text-sm text-center">{err}</div>}
        <button data-testid="login-submit" disabled={busy} className="btn-gold mt-2">
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
      </motion.form>
      <div className="mt-6 text-center text-sm text-[var(--ivory-mute)]">
        New here? <Link to="/auth/register" className="text-[var(--gold-300)]">Create an account</Link>
      </div>
      <div className="mt-2 text-center text-sm">
        <Link to="/auth/forgot-password" className="text-[var(--ivory-mute)] hover:text-[var(--gold-300)]" data-testid="forgot-password-link">Forgot password?</Link>
      </div>
      <div className="mt-auto text-center text-[10px] text-[var(--ivory-mute)] tracking-widest pt-6">
        Demo: demo@aurique.com / Aurique123!
      </div>
    </div>
  );
}

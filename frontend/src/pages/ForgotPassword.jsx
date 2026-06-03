import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, KeyRound } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { useAuth } from '../lib/auth';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState('request'); // request | reset | done
  const [demoToken, setDemoToken] = useState('');
  const [token, setToken] = useState('');
  const [newPass, setNewPass] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const { forgotPassword, resetPassword } = useAuth();
  const navigate = useNavigate();

  const sendLink = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try {
      const data = await forgotPassword(email);
      setMsg(data.message);
      if (data.demo_token) { setDemoToken(data.demo_token); setToken(data.demo_token); }
      setStep('reset');
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Unable to send reset link');
    } finally { setBusy(false); }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      await resetPassword(token, newPass);
      setStep('done');
    } catch (e) {
      setErr(e?.response?.data?.detail || 'Reset failed');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen px-6 pt-12 pb-8 relative z-10 flex flex-col">
      <div className="flex flex-col items-center gap-3">
        <LogoMark size={56} />
        <div className="font-display gold-text text-2xl font-light tracking-[0.16em]">AURIQUE</div>
        <p className="text-[var(--ivory-mute)] text-[10px] tracking-[0.24em] uppercase">Recover access</p>
      </div>

      {step === 'request' && (
        <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onSubmit={sendLink} className="mt-10 flex flex-col gap-4">
          <div>
            <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Email</label>
            <div className="relative mt-2">
              <Mail size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ivory-mute)]" />
              <input data-testid="forgot-email" className="input-luxe pl-10" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="your@email.com" />
            </div>
          </div>
          {err && <div className="text-[var(--rose)] text-sm text-center">{err}</div>}
          <button data-testid="forgot-submit" disabled={busy} className="btn-gold mt-2">{busy ? 'Sending…' : 'Send reset link'}</button>
        </motion.form>
      )}

      {step === 'reset' && (
        <motion.form initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} onSubmit={submitReset} className="mt-8 flex flex-col gap-4">
          {msg && <div className="text-[var(--ivory-dim)] text-sm text-center">{msg}</div>}
          {demoToken && (
            <div className="glass p-3 rounded-xl text-[10px] text-[var(--ivory-mute)] tracking-wider">
              <span className="text-[var(--gold-300)]">DEMO MODE:</span> token auto-filled below. In production this is emailed.
            </div>
          )}
          <div>
            <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">Reset token</label>
            <input data-testid="reset-token" className="input-luxe mt-2 font-mono text-xs" required value={token} onChange={(e) => setToken(e.target.value)} />
          </div>
          <div>
            <label className="text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">New password</label>
            <div className="relative mt-2">
              <KeyRound size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ivory-mute)]" />
              <input data-testid="reset-newpass" className="input-luxe pl-10" type="password" required minLength={6} value={newPass} onChange={(e) => setNewPass(e.target.value)} placeholder="At least 6 characters" />
            </div>
          </div>
          {err && <div className="text-[var(--rose)] text-sm text-center">{err}</div>}
          <button data-testid="reset-submit" disabled={busy} className="btn-gold mt-2">{busy ? 'Updating…' : 'Update password'}</button>
        </motion.form>
      )}

      {step === 'done' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-12 flex flex-col items-center gap-5 text-center">
          <div className="w-20 h-20 rounded-full gold-fill flex items-center justify-center">
            <KeyRound size={28} className="text-[#1A1208]" />
          </div>
          <div className="font-display gold-text text-2xl">Password updated</div>
          <p className="text-[var(--ivory-dim)]">You can now sign in with your new password.</p>
          <button data-testid="reset-done-login" className="btn-gold w-full" onClick={() => navigate('/auth/login')}>Sign in</button>
        </motion.div>
      )}

      <div className="mt-6 text-center text-sm text-[var(--ivory-mute)]">
        <Link to="/auth/login" className="text-[var(--gold-300)]">← Back to sign in</Link>
      </div>
    </div>
  );
}

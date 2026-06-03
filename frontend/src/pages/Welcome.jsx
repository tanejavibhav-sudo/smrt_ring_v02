import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { LogoMark, LogoWordmark } from '../components/Logo';
import { useAuth } from '../lib/auth';

export function Welcome() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) {
      navigate('/', { replace: true });
    }
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-between px-6 py-12 relative z-10">
      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, ease: [0.22, 0.61, 0.36, 1] }}
        >
          <LogoMark size={130} />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.6 }}
        >
          <LogoWordmark />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 0.9 }}
          className="font-display italic text-lg text-[var(--ivory-dim)] text-center max-w-xs"
        >
          Adorn your wellness.<br/>Live in radiant balance.
        </motion.p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.6 }}
        className="w-full flex flex-col gap-3"
      >
        <button data-testid="welcome-get-started" className="btn-gold w-full" onClick={() => navigate('/onboarding')}>
          Begin Your Journey
        </button>
        <button data-testid="welcome-have-account" className="btn-ghost w-full" onClick={() => navigate('/auth/login')}>
          I already have an account
        </button>
      </motion.div>
    </div>
  );
}

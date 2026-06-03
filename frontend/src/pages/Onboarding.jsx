import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Heart, Moon } from 'lucide-react';
import { LogoWordmark } from '../components/Logo';

const slides = [
  {
    icon: Sparkles,
    title: 'Effortless Pairing',
    body: 'Connect your Aurique ring or bracelet in seconds. One discreet companion, always with you.',
  },
  {
    icon: Heart,
    title: 'Continuous Insights',
    body: 'Heart rate, SpO\u2082, temperature and stress \u2014 tracked elegantly throughout your day and night.',
  },
  {
    icon: Moon,
    title: 'Restful Recovery',
    body: 'Deep sleep analysis and recovery scores designed to help you wake up radiant.',
  },
];

export function Onboarding() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const last = step === slides.length - 1;
  const S = slides[step];
  return (
    <div className="min-h-screen flex flex-col px-6 pt-12 pb-8 relative z-10">
      <div className="flex justify-center"><LogoWordmark size="md" subtitle={false} /></div>
      <div className="flex-1 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.5 }}
            className="flex flex-col items-center text-center gap-6 max-w-sm"
          >
            <div className="w-24 h-24 rounded-full glass flex items-center justify-center">
              <S.icon size={36} className="text-[var(--gold-300)]" strokeWidth={1.3} />
            </div>
            <h2 className="font-display text-3xl gold-text font-light">{S.title}</h2>
            <p className="text-[var(--ivory-dim)] leading-relaxed">{S.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex justify-center gap-2 mb-6">
        {slides.map((_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all ${i === step ? 'w-8 gold-fill' : 'w-1.5 bg-[var(--hairline-strong)]'}`}
          />
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <button
          data-testid="onboarding-next"
          className="btn-gold w-full"
          onClick={() => last ? navigate('/auth/register') : setStep(step + 1)}
        >
          {last ? 'Create my account' : 'Continue'}
        </button>
        <button
          data-testid="onboarding-login"
          className="btn-ghost w-full"
          onClick={() => navigate('/auth/login')}
        >
          Sign in instead
        </button>
      </div>
    </div>
  );
}

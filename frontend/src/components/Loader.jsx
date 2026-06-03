import React from 'react';

export function Loader({ label = 'Loading' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <div className="relative w-12 h-12">
        <div className="absolute inset-0 rounded-full border border-[var(--hairline)]" />
        <div className="absolute inset-0 rounded-full border-t border-[var(--gold-300)] animate-spin" />
      </div>
      <div className="text-[10px] tracking-[0.32em] uppercase text-[var(--ivory-mute)]">{label}</div>
    </div>
  );
}

export function ScreenLoader() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <Loader />
    </div>
  );
}

import React from 'react';

export function RingProgress({ value = 0, size = 120, stroke = 8, label, sub, suffix = '%' }) {
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, value || 0));
  const dash = (clamped / 100) * circ;
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`ring-grad-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F4E4D9" />
            <stop offset="40%" stopColor="#E8CCAB" />
            <stop offset="100%" stopColor="#B68A52" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="rgba(248,243,236,0.08)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={`url(#ring-grad-${size})`}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ - dash}`}
          style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.22,0.61,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-display gold-text text-3xl font-light leading-none">
          {Math.round(clamped)}<span className="text-base">{suffix}</span>
        </div>
        {label && <div className="mt-1 text-[10px] tracking-[0.24em] uppercase text-[var(--ivory-mute)]">{label}</div>}
        {sub && <div className="mt-0.5 text-[10px] text-[var(--ivory-mute)]">{sub}</div>}
      </div>
    </div>
  );
}

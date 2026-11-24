import React from 'react';

/**
 * Recovery / Aura ring used in the LUMIÈRE hero card.
 *
 *   value   0–100       completion percentage of the arc
 *   size    pixels      outer diameter
 *   label   small cap   rendered above the number (e.g. RECOVERY)
 *   sub     italic      rendered below the number (e.g. Calm balance)
 *
 * The arc opens at the top-centre and sweeps clockwise so it reads as a
 * crescent even at low values — the reference image shows ~80% arc at value=75.
 */
export function RecoveryRing({ value = 0, size = 190, stroke = 2.4, label = 'RECOVERY', sub = 'Calm balance' }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value || 0));
  const dash = (clamped / 100) * circ;
  const gradId = `aura-${size}`;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90 overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%"  stopColor="#F4E4D9" />
            <stop offset="45%" stopColor="#E8CCAB" />
            <stop offset="100%" stopColor="#B68A52" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          stroke="var(--ring-track)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={`url(#${gradId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${dash} ${circ - dash}`}
          style={{ transition: 'stroke-dasharray 0.9s cubic-bezier(0.22,0.61,0.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="text-[9px] tracking-[0.42em] font-mono" style={{ color: 'var(--text-mute)' }}>{label}</div>
        <div className="font-display gold-text font-light leading-[0.9] mt-2" style={{ fontSize: Math.round(size * 0.42) }}>
          {Math.round(clamped)}
        </div>
        {sub && (
          <div className="font-display italic mt-1 text-[14px]" style={{ color: 'var(--text-secondary)' }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

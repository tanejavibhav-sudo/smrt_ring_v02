import React from 'react';

export function LogoMark({ size = 56 }) {
  // Stylized recreation of the Aurique dotted-diamond mark
  const dots = [
    // Top row
    { x: 3, y: 0, r: 1.6 }, { x: 1, y: 1, r: 2.1 }, { x: 5, y: 1, r: 2.1 },
    // Upper diamond row
    { x: 0, y: 2, r: 2.4 }, { x: 2, y: 2, r: 3.4 }, { x: 4, y: 2, r: 3.4 }, { x: 6, y: 2, r: 2.4 },
    // Center row
    { x: 1, y: 3, r: 2.8 }, { x: 3, y: 3, r: 4.4 }, { x: 5, y: 3, r: 2.8 },
    // Lower diamond row
    { x: 0, y: 4, r: 2.4 }, { x: 2, y: 4, r: 3.4 }, { x: 4, y: 4, r: 3.4 }, { x: 6, y: 4, r: 2.4 },
    // Bottom
    { x: 1, y: 5, r: 2.1 }, { x: 5, y: 5, r: 2.1 }, { x: 3, y: 6, r: 1.6 },
  ];
  const cell = size / 7;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Aurique">
      <defs>
        <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4E4D9" />
          <stop offset="35%" stopColor="#E8CCAB" />
          <stop offset="70%" stopColor="#C9A36A" />
          <stop offset="100%" stopColor="#8B6B3D" />
        </linearGradient>
      </defs>
      {dots.map((d, i) => (
        <circle
          key={i}
          cx={d.x * cell + cell / 2}
          cy={d.y * cell + cell / 2}
          r={d.r}
          fill="url(#goldGrad)"
        />
      ))}
    </svg>
  );
}

export function LogoWordmark({ subtitle = true, size = 'lg' }) {
  const sz = size === 'lg' ? 'text-4xl' : size === 'md' ? 'text-2xl' : 'text-xl';
  return (
    <div className="flex flex-col items-center">
      <div className={`font-display gold-text ${sz} font-light tracking-[0.32em]`}>AURIQUE</div>
      {subtitle && (
        <div className="mt-1 text-[10px] tracking-[0.42em] text-[var(--ivory-mute)]">BY SMART SENSE</div>
      )}
    </div>
  );
}

import React from 'react';
import { cn } from '../lib/utils';

/**
 * Theme-aware surface card. Uses `--surface-raised` and `--hairline` tokens
 * so it blends with both Pearl and Onyx palettes.
 */
export function GlassCard({ className, children, onClick, flat = false, ...props }) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'p-5 rounded-[22px] relative',
        onClick && 'cursor-pointer active:scale-[0.99] transition-transform',
        !flat && 'glass-hairline',
        className,
      )}
      style={{ background: 'var(--surface-raised)', border: '1px solid var(--hairline)' }}
      {...props}
    >
      {children}
    </div>
  );
}

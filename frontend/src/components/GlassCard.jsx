import React from 'react';
import { cn } from '../lib/utils';

export function GlassCard({ className, children, onClick, ...props }) {
  return (
    <div
      onClick={onClick}
      className={cn('glass p-5', onClick && 'cursor-pointer active:scale-[0.99] transition-transform', className)}
      {...props}
    >
      {children}
    </div>
  );
}

import React from 'react';
import { FlaskConical } from 'lucide-react';

/**
 * Small badge rendered wherever a value's data source is non-real:
 *   - backend simulation (BLE adapter fell back)
 *   - sample device in the scan list
 *   - any Aurique protocol frame with header-flags bit 3 (IS_SIMULATED) set
 *
 * Per Phase-8 engineering rule: "the mobile UI must never let a user confuse
 * simulated data with a real measurement."
 */
export const SimBadge = ({ size = 'sm', className = '', label = 'Simulated' }) => {
  const sizes = {
    xs: 'text-[8.5px] px-1.5 py-[2px] gap-0.5',
    sm: 'text-[9.5px] px-2 py-[3px] gap-1',
    md: 'text-[11px] px-2.5 py-1 gap-1.5',
  };
  const icon = { xs: 9, sm: 10, md: 12 }[size] || 10;

  return (
    <span
      data-testid="sim-badge"
      title="Data from simulator — not a real measurement"
      className={`inline-flex items-center rounded-full border border-[var(--hairline-strong)] bg-[rgba(201,167,120,0.08)] text-[var(--gold-300)] tracking-[0.18em] uppercase font-mono ${sizes[size] || sizes.sm} ${className}`}
    >
      <FlaskConical size={icon} className="shrink-0" />
      {label}
    </span>
  );
};

/**
 * Convenience predicate — returns true when a reading or device should be
 * rendered with the simulator badge. Consumers only have to pass whatever
 * they already have (reading object, device object, adapter platform, …).
 */
export function isSimulatedSource({ source, _real, platform } = {}) {
  if (source === 'simulator' || source === 'sample' || source === 'sim') return true;
  if (_real === false) return true;
  if (platform === 'simulation') return true;
  return false;
}

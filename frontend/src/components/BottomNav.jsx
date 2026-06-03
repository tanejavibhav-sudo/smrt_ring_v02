import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, BarChart3, Watch, User } from 'lucide-react';

const items = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/device', label: 'Device', icon: Watch },
  { to: '/profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-50"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0)' }}
      data-testid="bottom-nav"
    >
      <div className="mx-3 mb-3 rounded-[26px] glass flex items-center justify-around px-2 py-2">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            data-testid={`nav-${label.toLowerCase()}`}
            className={({ isActive }) => `relative flex-1 flex flex-col items-center gap-1 py-2 px-1 rounded-2xl transition-all ${
              isActive ? 'text-[var(--ivory)]' : 'text-[var(--ivory-mute)] hover:text-[var(--ivory-dim)]'
            }`}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute inset-1 rounded-2xl gold-fill-soft border border-[var(--hairline-strong)]" />
                )}
                <Icon size={20} className="relative z-10" strokeWidth={isActive ? 2.2 : 1.6} />
                <span className="relative z-10 text-[10px] tracking-[0.18em] uppercase">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

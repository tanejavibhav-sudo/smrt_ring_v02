import React from 'react';
import { ChevronLeft, Bell } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';

export function PageHeader({ title, subtitle, back = true, right = null }) {
  const navigate = useNavigate();
  const loc = useLocation();
  const isHome = loc.pathname === '/';
  return (
    <div className="flex items-center justify-between px-5 pt-6 pb-3 relative z-10">
      <div className="w-9">
        {back && !isHome && (
          <button
            data-testid="back-button"
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full glass flex items-center justify-center"
          >
            <ChevronLeft size={18} className="text-[var(--ivory-dim)]" />
          </button>
        )}
      </div>
      <div className="flex-1 text-center">
        {title && <div className="font-display text-xl gold-text font-light tracking-[0.12em]">{title}</div>}
        {subtitle && <div className="text-[10px] tracking-[0.28em] uppercase text-[var(--ivory-mute)] mt-0.5">{subtitle}</div>}
      </div>
      <div className="w-9 flex justify-end">{right}</div>
    </div>
  );
}

export function BellButton({ unread = 0, onClick }) {
  return (
    <button
      data-testid="alerts-bell"
      onClick={onClick}
      className="relative w-9 h-9 rounded-full glass flex items-center justify-center"
    >
      <Bell size={16} className="text-[var(--ivory-dim)]" />
      {unread > 0 && (
        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full gold-fill" />
      )}
    </button>
  );
}

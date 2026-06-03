import React from 'react';
import { BottomNav } from './BottomNav';
import { useLocation } from 'react-router-dom';

const HIDE_NAV_ROUTES = ['/welcome', '/onboarding', '/auth/login', '/auth/register', '/auth/forgot-password', '/pair'];

export function MobileShell({ children, hideNav }) {
  const loc = useLocation();
  const shouldHide = hideNav ?? HIDE_NAV_ROUTES.some((r) => loc.pathname === r || loc.pathname.startsWith(`${r}/`));
  return (
    <div className="shell">
      <div className="particles" />
      <div className="shell-scroll">
        {children}
      </div>
      {!shouldHide && <BottomNav />}
    </div>
  );
}

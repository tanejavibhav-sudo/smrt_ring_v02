import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ScreenLoader } from './Loader';

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <ScreenLoader />;
  if (!user) return <Navigate to="/welcome" state={{ from: loc }} replace />;
  return children;
}

export function DeviceRequiredRoute({ device, children }) {
  if (!device) return <Navigate to="/pair" replace />;
  return children;
}

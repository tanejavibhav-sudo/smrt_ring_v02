import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = localStorage.getItem('aurique_token');
    if (!token) { setUser(null); setLoading(false); return; }
    try {
      const r = await api.get('/auth/me');
      setUser(r.data);
    } catch (e) {
      localStorage.removeItem('aurique_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = async (email, password) => {
    const r = await api.post('/auth/login', { email, password });
    localStorage.setItem('aurique_token', r.data.access_token);
    if (r.data.refresh_token) localStorage.setItem('aurique_refresh', r.data.refresh_token);
    setUser(r.data.user);
    return r.data.user;
  };

  const register = async (email, password, name) => {
    const r = await api.post('/auth/register', { email, password, name });
    localStorage.setItem('aurique_token', r.data.access_token);
    if (r.data.refresh_token) localStorage.setItem('aurique_refresh', r.data.refresh_token);
    setUser(r.data.user);
    return r.data.user;
  };

  const logout = () => {
    localStorage.removeItem('aurique_token');
    localStorage.removeItem('aurique_refresh');
    setUser(null);
  };

  const forgotPassword = async (email) => {
    const r = await api.post('/auth/forgot-password', { email });
    return r.data;
  };

  const resetPassword = async (token, new_password) => {
    const r = await api.post('/auth/reset-password', { token, new_password });
    return r.data;
  };

  const updateProfile = async (data) => {
    const r = await api.put('/profile', data);
    setUser(r.data);
    return r.data;
  };

  return (
    <AuthCtx.Provider value={{ user, loading, login, register, logout, refresh, updateProfile, forgotPassword, resetPassword }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

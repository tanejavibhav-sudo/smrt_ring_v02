import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || '';
export const API_BASE = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('aurique_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Refresh-token interceptor: silently rotate access token on 401 ────
let refreshInFlight = null;
async function _doRefresh() {
  const refresh = localStorage.getItem('aurique_refresh');
  if (!refresh) return null;
  try {
    const resp = await axios.post(`${API_BASE}/auth/refresh`, { refresh_token: refresh });
    localStorage.setItem('aurique_token', resp.data.access_token);
    if (resp.data.refresh_token) localStorage.setItem('aurique_refresh', resp.data.refresh_token);
    return resp.data.access_token;
  } catch {
    localStorage.removeItem('aurique_token');
    localStorage.removeItem('aurique_refresh');
    return null;
  }
}

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const original = err?.config;
    if (err?.response?.status === 401 && original && !original._retried) {
      original._retried = true;
      refreshInFlight = refreshInFlight || _doRefresh();
      const newToken = await refreshInFlight;
      refreshInFlight = null;
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api.request(original);
      }
      if (!window.location.pathname.startsWith('/auth') && window.location.pathname !== '/welcome') {
        window.location.href = '/auth/login';
      }
    }
    return Promise.reject(err);
  }
);

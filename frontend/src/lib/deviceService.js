/**
 * Aurique DeviceService
 *
 * This service abstracts the smart ring / bracelet. It uses two layers:
 *
 *   1. **bleAdapter** (real BLE) — Capacitor native on mobile, Web Bluetooth
 *      in compatible browsers. Used for raw radio operations (scan, connect,
 *      live sensor reads).
 *   2. **Backend simulation** — Used as the source of truth for paired-device
 *      state, history, insights, alerts, scheduled readings. Also the
 *      fallback on platforms with no BLE (iOS Safari, etc.).
 *
 * The two layers cooperate: when real BLE is available, scan returns a merged
 * list (real devices + sample Aurique devices from the simulator so the UI
 * is testable without hardware). Pairing always records the device on the
 * server so the rest of the app keeps working unchanged.
 */
import { api } from './api';
import { bleAdapter } from './bleAdapter';

export const deviceService = {
  // Expose BLE adapter metadata so screens can show the active transport.
  get bleAdapter() { return bleAdapter; },

  // Discovery
  async scan() {
    const tasks = [api.get('/device/scan').then((r) => r.data).catch(() => [])];
    if (bleAdapter.available) {
      tasks.push(bleAdapter.scan().catch(() => []));
    }
    const [backendDevices, bleDevices] = await Promise.all(tasks);
    // Merge: real BLE devices first (clearly labeled), then sample devices.
    const real = (bleDevices || []).map((d) => ({ ...d, _real: true }));
    const sim = (backendDevices || []).filter((b) => !real.some((r) => r.id === b.id));
    return [...real, ...sim];
  },

  // Pairing
  async pair(deviceId) {
    const { data } = await api.post('/device/pair', { device_id: deviceId });
    return data;
  },
  async unpair() {
    const { data } = await api.post('/device/unpair');
    return data;
  },
  async reset() {
    const { data } = await api.post('/device/reset');
    return data;
  },

  // Connection
  async reconnect() {
    const { data } = await api.post('/device/reconnect');
    return data;
  },
  async disconnect() {
    const { data } = await api.post('/device/disconnect');
    return data;
  },

  // Current device
  async getDevice() {
    const { data } = await api.get('/device/me');
    return data;
  },

  // Settings
  async updateSettings(settings) {
    const { data } = await api.put('/device/settings', settings);
    return data;
  },

  // Readings
  async checkNow() {
    const { data } = await api.post('/device/check-now');
    return data;
  },
  async latest() {
    const { data } = await api.get('/readings/latest');
    return data;
  },
  async history(metric, range_ = 'day') {
    const { data } = await api.get('/readings/history', { params: { metric, range_ } });
    return data;
  },

  // Insights
  async insights(period = 'daily') {
    const { data } = await api.get(`/insights/${period}`);
    return data;
  },

  // Sleep
  async sleepLatest() {
    const { data } = await api.get('/sleep/latest');
    return data;
  },
  async sleepHistory(days = 7) {
    const { data } = await api.get('/sleep/history', { params: { days } });
    return data;
  },
  async sleepInsights() {
    const { data } = await api.get('/sleep/insights');
    return data;
  },
  async sleepReport(period = 'weekly') {
    const { data } = await api.get(`/sleep/report/${period}`);
    return data;
  },

  // Alerts
  async alerts() {
    const { data } = await api.get('/alerts');
    return data;
  },
  async markAlertRead(id) {
    const { data } = await api.put(`/alerts/${id}/read`);
    return data;
  },
  async markAllAlertsRead() {
    const { data } = await api.post('/alerts/mark-all-read');
    return data;
  },

  // Firmware
  async firmwareUpdate() {
    const { data } = await api.post('/device/firmware-update');
    return data;
  },
  async firmwareStatus() {
    const { data } = await api.get('/device/firmware-status');
    return data;
  },
  async firmwareInfo() {
    const { data } = await api.get('/device/firmware-info');
    return data;
  },

  // Privacy
  async exportData() {
    const { data } = await api.post('/privacy/export');
    return data;
  },
  async deleteAccount() {
    const { data } = await api.delete('/privacy/data');
    return data;
  },

  // QA helper
  async devSetBattery(level) {
    const { data } = await api.post('/device/dev/set-battery', { level });
    return data;
  },
};

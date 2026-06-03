/**
 * Aurique DeviceService
 *
 * This service abstracts the smart ring / bracelet over a thin API surface that
 * intentionally mirrors what a real BLE manager (e.g. react-native-ble-plx)
 * would expose. In this build, all reads/writes proxy to the backend which
 * simulates device behavior. Swapping in a real BLE implementation later
 * only requires replacing the bodies of these methods.
 */
import { api } from './api';

export const deviceService = {
  // Discovery
  async scan() {
    const { data } = await api.get('/device/scan');
    return data;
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

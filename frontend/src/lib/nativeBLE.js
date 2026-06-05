/**
 * Native BLE service — Capacitor-only wrapper around @capacitor-community/bluetooth-le.
 * On the web (PWA) Capacitor.isNativePlatform() is false so methods short-circuit;
 * the simulated deviceService is used instead.
 *
 * Replace SERVICE_UUID + CHAR_UUIDs below with values from the BraveChip
 * ChipletRing-APPSDK datasheet and implement parseFrame() per the vendor's
 * byte-layout spec.
 */
import { Capacitor } from '@capacitor/core';
import { BleClient, numbersToDataView, dataViewToNumbers } from '@capacitor-community/bluetooth-le';

// Standard Heart Rate service used as fallback. Update once vendor SDK is integrated.
const SERVICE_UUID = '0000180d-0000-1000-8000-00805f9b34fb';
const HR_CHAR_UUID = '00002a37-0000-1000-8000-00805f9b34fb';
const BATTERY_SERVICE = '0000180f-0000-1000-8000-00805f9b34fb';
const BATTERY_CHAR = '00002a19-0000-1000-8000-00805f9b34fb';

// Aurique vendor protocol placeholders
const AURIQUE_SERVICE = SERVICE_UUID;
const AURIQUE_TX_CHAR = HR_CHAR_UUID;
const AURIQUE_RX_CHAR = HR_CHAR_UUID;

export const nativeBLE = {
  isNative() {
    return Capacitor.isNativePlatform();
  },

  async initialize() {
    if (!this.isNative()) return;
    await BleClient.initialize({ androidNeverForLocation: true });
  },

  async requestPermissions() {
    if (!this.isNative()) return true;
    try {
      const enabled = await BleClient.isEnabled();
      if (!enabled) await BleClient.requestEnable();
      return true;
    } catch {
      return false;
    }
  },

  async scan(durationMs = 6000) {
    if (!this.isNative()) return [];
    await this.initialize();
    await this.requestPermissions();

    const found = new Map();
    await BleClient.requestLEScan(
      { services: [], allowDuplicates: false, namePrefix: 'Aurique' },
      (result) => {
        if (result.device && result.device.deviceId) found.set(result.device.deviceId, result);
      }
    );
    await new Promise((r) => setTimeout(r, durationMs));
    await BleClient.stopLEScan();

    return Array.from(found.values()).map((r) => ({
      id: r.device.deviceId,
      name: r.device.name || 'Aurique Device',
      model: 'Ring Pro',
      type: 'ring',
      rssi: r.rssi ?? -60,
      color: 'Rose Gold',
    }));
  },

  async connect(deviceId) {
    if (!this.isNative()) return;
    await BleClient.connect(deviceId, () => console.log('Aurique device disconnected'));
  },

  async disconnect(deviceId) {
    if (!this.isNative()) return;
    await BleClient.disconnect(deviceId);
  },

  async readBattery(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, BATTERY_SERVICE, BATTERY_CHAR);
      const bytes = dataViewToNumbers(dv);
      return bytes[0] ?? null;
    } catch {
      return null;
    }
  },

  async readHeartRate(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, SERVICE_UUID, HR_CHAR_UUID);
      const bytes = dataViewToNumbers(dv);
      return bytes[1] ?? null;
    } catch {
      return null;
    }
  },

  async subscribe(deviceId, onFrame) {
    if (!this.isNative()) return;
    await BleClient.startNotifications(deviceId, AURIQUE_SERVICE, AURIQUE_TX_CHAR, (value) => {
      const bytes = dataViewToNumbers(value);
      onFrame(this.parseFrame(bytes));
    });
  },

  async write(deviceId, command) {
    if (!this.isNative()) return;
    await BleClient.write(deviceId, AURIQUE_SERVICE, AURIQUE_RX_CHAR, numbersToDataView(command));
  },

  parseFrame(bytes) {
    if (bytes.length < 2) return { opcode: 0, payload: [] };
    return { opcode: bytes[0], payload: bytes.slice(1, bytes.length - 1) };
  },
};

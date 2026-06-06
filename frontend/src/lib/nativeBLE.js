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

// === BraveChip Aurique ring UUIDs (from BCLRingSDK_New 1.1.18) ===
// Source: ChipletRing-APPSDK iOS framework abi.json
const AURIQUE_PRIMARY_SERVICE = '5833FF01-9B8B-5191-6142-22A4536EF123';
const AURIQUE_TX_NOTIFY_CHAR  = '5833FF02-9B8B-5191-6142-22A4536EF123'; // ring → app stream
const AURIQUE_RX_WRITE_CHAR   = '5833FF03-9B8B-5191-6142-22A4536EF123'; // app → ring commands
const AURIQUE_CONFIG_CHAR     = '5833FF04-9B8B-5191-6142-22A4536EF123';

// Auxiliary BAE800xx service (used for device info / battery on newer firmware)
const AURIQUE_AUX_SERVICE     = 'BAE80001-4F05-4503-8E65-3AF1F7329D1F';
const AURIQUE_AUX_NOTIFY      = 'BAE80010-4F05-4503-8E65-3AF1F7329D1F';
const AURIQUE_AUX_WRITE       = 'BAE80011-4F05-4503-8E65-3AF1F7329D1F';

// Legacy Apollo / OTA (00002760-08C2-11E1-9073-0E8AC72Exxxx)
//   svc: ...E1001   RX (write): ...E0001   TX (notify): ...E0002
const APOLLO_OTA_SERVICE      = '00002760-08C2-11E1-9073-0E8AC72E1001';
const APOLLO_OTA_WRITE_CHAR   = '00002760-08C2-11E1-9073-0E8AC72E0001';
const APOLLO_OTA_NOTIFY_CHAR  = '00002760-08C2-11E1-9073-0E8AC72E0002';

// Standard Bluetooth SIG profiles (also present on the ring)
const SERVICE_UUID = AURIQUE_PRIMARY_SERVICE;
const HR_CHAR_UUID = '00002a37-0000-1000-8000-00805f9b34fb';
const BATTERY_SERVICE = '0000180f-0000-1000-8000-00805f9b34fb';
const BATTERY_CHAR = '00002a19-0000-1000-8000-00805f9b34fb';

// Aliases used by the rest of this file
const AURIQUE_SERVICE = AURIQUE_PRIMARY_SERVICE;
const AURIQUE_TX_CHAR = AURIQUE_TX_NOTIFY_CHAR;
const AURIQUE_RX_CHAR = AURIQUE_RX_WRITE_CHAR;

export const nativeBLE = {
  platform: 'native',

  isNative() {
    return Capacitor.isNativePlatform();
  },

  async initialize() {
    if (!this.isNative()) return;
    await BleClient.initialize({ androidNeverForLocation: true });
  },

  isConnected(deviceId) {
    // Capacitor BLE plugin doesn't expose a sync check; the adapter caller
    // tracks state. Returning false is safe: it only affects UI.
    return false;
  },

  async readFirmwareVersion(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, '0000180a-0000-1000-8000-00805f9b34fb', '00002a26-0000-1000-8000-00805f9b34fb');
      const bytes = dataViewToNumbers(dv);
      return String.fromCharCode(...bytes);
    } catch {
      return null;
    }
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

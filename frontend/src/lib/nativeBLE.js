/**
 * Native BLE service — Capacitor wrapper around
 * `@capacitor-community/bluetooth-le`. On web (PWA) `Capacitor.isNativePlatform()`
 * is false and every method short-circuits so the bleAdapter can fall back
 * to Web Bluetooth or backend simulation.
 *
 * All UUIDs come from the centralised registry at `./ble/uuids` which is
 * itself sourced from the BraveChip ChipletRing-APPSDK (see that file for
 * provenance + protocol reference).
 */
import { Capacitor } from '@capacitor/core';
import { BleClient, numbersToDataView, dataViewToNumbers } from '@capacitor-community/bluetooth-le';
import { UUID, SCAN_FILTERS } from './ble/uuids';
import { parseFrame, encodeCommand } from './ble/frameParser';

export const nativeBLE = {
  platform: 'native',
  uuids: UUID,

  isNative() {
    return Capacitor.isNativePlatform();
  },

  async initialize() {
    if (!this.isNative()) return;
    await BleClient.initialize({ androidNeverForLocation: true });
  },

  /**
   * Capacitor BLE plugin doesn't expose a sync `isConnected` — the
   * adapter caller tracks state. Returning false is safe; only UI is
   * affected.
   */
  isConnected() {
    return false;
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
      {
        // No `services` filter — the ring's advertising payload may not
        // include the service UUID. We post-filter by name prefix.
        allowDuplicates: false,
      },
      (result) => {
        const dev = result?.device;
        if (!dev?.deviceId) return;
        const name = dev.name || dev.localName || '';
        const matchesPrefix = SCAN_FILTERS.namePrefixes.some((p) =>
          name.toLowerCase().startsWith(p.toLowerCase())
        );
        // Keep advertised devices that match a prefix OR advertise one of
        // our known services (Capacitor returns serviceUUIDs in result).
        const matchesService =
          Array.isArray(result.serviceUUIDs) &&
          result.serviceUUIDs.some((u) =>
            SCAN_FILTERS.services.includes((u || '').toLowerCase())
          );
        if (matchesPrefix || matchesService) found.set(dev.deviceId, result);
      }
    );
    await new Promise((r) => setTimeout(r, durationMs));
    await BleClient.stopLEScan();

    return Array.from(found.values()).map((r) => ({
      id: r.device.deviceId,
      name: r.device.name || r.device.localName || 'Aurique Device',
      model: 'Ring Pro',
      type: 'ring',
      rssi: r.rssi ?? -60,
      color: 'Rose Gold',
      _real: true,
    }));
  },

  async connect(deviceId) {
    if (!this.isNative()) return;
    await BleClient.connect(deviceId, () => console.log('[nativeBLE] device disconnected'));
    return { id: deviceId };
  },

  async disconnect(deviceId) {
    if (!this.isNative()) return;
    await BleClient.disconnect(deviceId);
  },

  async readBattery(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, UUID.batteryService, UUID.batteryLevel);
      const bytes = dataViewToNumbers(dv);
      return bytes[0] ?? null;
    } catch {
      return null;
    }
  },

  async readHeartRate(deviceId) {
    // Standard 0x2A37 HR Measurement is notify-only on most devices; this
    // helper is best-effort — callers should prefer subscribe() for live.
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, UUID.hrService, UUID.hrMeasurement);
      const bytes = dataViewToNumbers(dv);
      const flags = bytes[0] ?? 0;
      const is16 = flags & 0x01;
      return is16 ? (bytes[1] | (bytes[2] << 8)) : (bytes[1] ?? null);
    } catch {
      return null;
    }
  },

  async readFirmwareVersion(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, UUID.deviceInfo, UUID.firmwareRev);
      const bytes = dataViewToNumbers(dv);
      return String.fromCharCode(...bytes).trim();
    } catch {
      return null;
    }
  },

  async readManufacturer(deviceId) {
    if (!this.isNative()) return null;
    try {
      const dv = await BleClient.read(deviceId, UUID.deviceInfo, UUID.manufacturer);
      return String.fromCharCode(...dataViewToNumbers(dv)).trim();
    } catch {
      return null;
    }
  },

  /**
   * Subscribe to the primary notify characteristic. The vendor SDK
   * streams history records here as a packed little-endian struct —
   * see `ble/frameParser.js` for the layout.
   *
   * `onFrame` is called with a normalised frame object:
   *   { kind, record?, opcode?, hex, raw, bytes }
   */
  async subscribe(deviceId, onFrame) {
    if (!this.isNative()) return null;
    const cb = (value) => {
      const bytes = dataViewToNumbers(value);
      const parsed = parseFrame(bytes);
      onFrame({ ...parsed, bytes });
    };
    await BleClient.startNotifications(deviceId, UUID.primaryService, UUID.primaryNotify, cb);
    return async () => {
      try {
        await BleClient.stopNotifications(deviceId, UUID.primaryService, UUID.primaryNotify);
      } catch { /* noop */ }
    };
  },

  /**
   * Write a raw command frame to the primary write characteristic.
   * Use the `OPCODE` constants from `ble/frameParser` for known commands.
   */
  async write(deviceId, opcode, payload = []) {
    if (!this.isNative()) return;
    const bytes = encodeCommand(opcode, payload);
    await BleClient.write(deviceId, UUID.primaryService, UUID.primaryWrite, numbersToDataView(bytes));
  },
};

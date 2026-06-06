/**
 * Unified BLE adapter — auto-selects the best available implementation:
 *
 *   1. Capacitor native (iOS / Android shell)  → src/lib/nativeBLE.js
 *   2. Web Bluetooth (Chrome/Edge/Opera)       → src/lib/webBLE.js
 *   3. None (e.g. iOS Safari, older browsers) → null  (deviceService falls
 *      back to the backend simulation)
 *
 * The public surface is intentionally minimal so the rest of the app never
 * needs to know which BLE stack is in use.
 */
import { Capacitor } from '@capacitor/core';
import { nativeBLE } from './nativeBLE';
import { webBLE } from './webBLE';
import { UUID } from './ble/uuids';
import { OPCODE } from './ble/frameParser';

function _pick() {
  if (Capacitor.isNativePlatform()) return { ...nativeBLE, platform: 'native' };
  if (webBLE.isAvailable()) return webBLE;
  return null;
}

const _impl = _pick();

export const bleAdapter = {
  /** 'native' | 'web-bluetooth' | 'simulation' */
  get platform() {
    return _impl ? _impl.platform : 'simulation';
  },
  /** Returns true when a real BLE stack is wired up. */
  get available() {
    return _impl !== null;
  },
  get label() {
    switch (this.platform) {
      case 'native': return 'Native BLE (Capacitor)';
      case 'web-bluetooth': return 'Web Bluetooth';
      default: return 'Simulation (backend)';
    }
  },
  /** Centralised UUID registry (BraveChip ChipletRing). */
  uuids: UUID,
  opcodes: OPCODE,

  // ── Methods proxied to the chosen implementation ─────────────────────
  async initialize() { return _impl ? _impl.initialize() : null; },
  async requestPermissions() { return _impl ? _impl.requestPermissions() : false; },
  async scan(durationMs) { return _impl ? _impl.scan(durationMs) : []; },
  async connect(deviceOrId) { return _impl ? _impl.connect(deviceOrId) : null; },
  async disconnect(deviceId) { return _impl ? _impl.disconnect(deviceId) : null; },
  isConnected(deviceId) { return _impl && _impl.isConnected ? _impl.isConnected(deviceId) : false; },
  async readBattery(deviceId) { return _impl ? _impl.readBattery(deviceId) : null; },
  async readHeartRate(deviceId) { return _impl ? _impl.readHeartRate(deviceId) : null; },
  async readFirmwareVersion(deviceId) { return _impl && _impl.readFirmwareVersion ? _impl.readFirmwareVersion(deviceId) : null; },
  async readManufacturer(deviceId) { return _impl && _impl.readManufacturer ? _impl.readManufacturer(deviceId) : null; },
  async subscribe(deviceId, onFrame) { return _impl ? _impl.subscribe(deviceId, onFrame) : null; },
  async write(deviceId, opcode, payload) { return _impl && _impl.write ? _impl.write(deviceId, opcode, payload) : null; },
};

/**
 * Web Bluetooth adapter — mirrors the surface of nativeBLE so they're
 * interchangeable behind `bleAdapter`.
 *
 * Available on Chrome / Edge / Opera (Android + desktop). iOS Safari is
 * not supported — we fall back to backend simulation there.
 *
 * All UUIDs come from `./ble/uuids` (sourced from the BraveChip
 * ChipletRing-APPSDK).
 */
import { UUID, SIG, SCAN_FILTERS } from './ble/uuids';
import { parseFrame, encodeCommand } from './ble/frameParser';

/** In-memory registry of GATT servers, keyed by device.id */
const _connections = new Map();

function _isAvailable() {
  return typeof navigator !== 'undefined' && !!navigator.bluetooth;
}

export const webBLE = {
  platform: 'web-bluetooth',
  uuids: UUID,

  isAvailable: _isAvailable,

  async initialize() { /* nothing to initialise on the web */ },

  async requestPermissions() {
    // Web Bluetooth grants permission only at the moment of requestDevice.
    return _isAvailable();
  },

  /**
   * Web Bluetooth requires a user gesture and shows a chooser — we
   * surface whatever device the user picks (one at a time).
   */
  async scan() {
    if (!_isAvailable()) return [];
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [
          { services: [UUID.primaryService] },
          { services: [UUID.ecgService] },
          { services: [UUID.otaService] },
          { services: [UUID.nordicDfuService] },
          ...SCAN_FILTERS.namePrefixes.map((namePrefix) => ({ namePrefix })),
        ],
        optionalServices: [
          UUID.primaryService,
          UUID.ecgService,
          UUID.otaService,
          UUID.nordicDfuService,
          SIG.battery,
          SIG.heartRate,
          SIG.deviceInfo,
        ],
      });
      return [{
        id: device.id,
        name: device.name || 'Bluetooth Device',
        model: 'Ring Pro',
        type: 'ring',
        rssi: -55,
        color: 'Rose Gold',
        _device: device,
        _real: true,
      }];
    } catch (e) {
      if (e && (e.name === 'NotFoundError' || e.name === 'NotAllowedError')) return [];
      throw e;
    }
  },

  async connect(deviceOrId) {
    if (!_isAvailable()) throw new Error('Web Bluetooth not available');
    const device = typeof deviceOrId === 'object' ? deviceOrId : null;
    if (!device) throw new Error('Web Bluetooth requires the device object from scan()');
    const server = await device.gatt.connect();
    _connections.set(device.id, { device, server });
    device.addEventListener('gattserverdisconnected', () => {
      _connections.delete(device.id);
    });
    return { id: device.id, name: device.name };
  },

  async disconnect(deviceId) {
    const c = _connections.get(deviceId);
    if (!c) return;
    if (c.server && c.server.connected) c.server.disconnect();
    _connections.delete(deviceId);
  },

  isConnected(deviceId) {
    const c = _connections.get(deviceId);
    return !!c && c.server.connected;
  },

  async readBattery(deviceId) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(SIG.battery);
      const ch = await svc.getCharacteristic(SIG.batteryLvl);
      const dv = await ch.readValue();
      return dv.getUint8(0);
    } catch {
      return null;
    }
  },

  async readHeartRate(deviceId) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(SIG.heartRate);
      const ch = await svc.getCharacteristic(SIG.hrMeasure);
      // HR Measurement is notify-only on most rings — we briefly subscribe
      // and resolve with the first value (or null after 5s timeout).
      return await new Promise(async (resolve) => {
        const cleanup = (val) => {
          ch.removeEventListener('characteristicvaluechanged', handler);
          ch.stopNotifications().catch(() => {});
          resolve(val);
        };
        const handler = (evt) => {
          const dv = evt.target.value;
          const flags = dv.getUint8(0);
          const is16 = flags & 0x01;
          const hr = is16 ? dv.getUint16(1, true) : dv.getUint8(1);
          cleanup(hr);
        };
        try {
          await ch.startNotifications();
          ch.addEventListener('characteristicvaluechanged', handler);
          setTimeout(() => cleanup(null), 5000);
        } catch {
          resolve(null);
        }
      });
    } catch {
      return null;
    }
  },

  async readFirmwareVersion(deviceId) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(SIG.deviceInfo);
      const ch = await svc.getCharacteristic(SIG.firmwareRev);
      const dv = await ch.readValue();
      return new TextDecoder().decode(dv).trim();
    } catch {
      return null;
    }
  },

  async readManufacturer(deviceId) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(SIG.deviceInfo);
      const ch = await svc.getCharacteristic(SIG.manufacturer);
      const dv = await ch.readValue();
      return new TextDecoder().decode(dv).trim();
    } catch {
      return null;
    }
  },

  /**
   * Subscribe to the primary notify characteristic (974cbe43). Each
   * payload is run through `parseFrame` so consumers receive a
   * structured `{ kind, record?, hex, raw, bytes }` object.
   */
  async subscribe(deviceId, onFrame) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(UUID.primaryService);
      const ch = await svc.getCharacteristic(UUID.primaryNotify);
      await ch.startNotifications();
      const handler = (evt) => {
        const dv = evt.target.value;
        const bytes = [];
        for (let i = 0; i < dv.byteLength; i++) bytes.push(dv.getUint8(i));
        const parsed = parseFrame(bytes);
        onFrame({ ...parsed, bytes });
      };
      ch.addEventListener('characteristicvaluechanged', handler);
      return async () => {
        ch.removeEventListener('characteristicvaluechanged', handler);
        await ch.stopNotifications().catch(() => {});
      };
    } catch {
      return null;
    }
  },

  /**
   * Write a raw command frame to 974cbe41.
   * Pair with `OPCODE` from `ble/frameParser` for known commands.
   */
  async write(deviceId, opcode, payload = []) {
    const c = _connections.get(deviceId);
    if (!c) throw new Error('not connected');
    try {
      const svc = await c.server.getPrimaryService(UUID.primaryService);
      const ch = await svc.getCharacteristic(UUID.primaryWrite);
      const bytes = encodeCommand(opcode, payload);
      await ch.writeValueWithoutResponse(new Uint8Array(bytes));
      return true;
    } catch (e) {
      return false;
    }
  },
};

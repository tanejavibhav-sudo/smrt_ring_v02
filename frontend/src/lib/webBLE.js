/**
 * Web Bluetooth adapter — same surface as nativeBLE so they're interchangeable.
 *
 * Available on Chrome / Edge / Opera on Android & desktop. NOT supported on
 * iOS Safari (Apple does not implement Web Bluetooth). On unsupported browsers
 * `isAvailable()` returns false and the deviceService falls back to the
 * backend simulation.
 *
 * Uses standard Bluetooth SIG profiles by default (Heart Rate + Battery)
 * so any generic BLE ring is discoverable. Override with the BraveChip
 * vendor UUIDs once integrated.
 */

// === BraveChip Aurique ring UUIDs (from BCLRingSDK_New 1.1.18) ===
const AURIQUE_PRIMARY_SERVICE = '5833ff01-9b8b-5191-6142-22a4536ef123';
const AURIQUE_TX_NOTIFY_CHAR  = '5833ff02-9b8b-5191-6142-22a4536ef123';
const AURIQUE_RX_WRITE_CHAR   = '5833ff03-9b8b-5191-6142-22a4536ef123';
const AURIQUE_AUX_SERVICE     = 'bae80001-4f05-4503-8e65-3af1f7329d1f';
const APOLLO_OTA_SERVICE      = '00002760-08c2-11e1-9073-0e8ac72e1001';

const HR_SERVICE = 0x180d;
const HR_CHAR = 0x2a37;
const BATTERY_SERVICE = 0x180f;
const BATTERY_CHAR = 0x2a19;
const DEVICE_INFO_SERVICE = 0x180a;
const FIRMWARE_CHAR = 0x2a26;

const AURIQUE_SERVICE = AURIQUE_PRIMARY_SERVICE;
const AURIQUE_TX_CHAR = AURIQUE_TX_NOTIFY_CHAR;

/** In-memory registry of GATT servers, keyed by device.id */
const _connections = new Map();

function _isAvailable() {
  return typeof navigator !== 'undefined' && !!navigator.bluetooth;
}

export const webBLE = {
  platform: 'web-bluetooth',

  isAvailable: _isAvailable,

  async initialize() { /* nothing to initialize on the web */ },

  async requestPermissions() {
    // Web Bluetooth requests permission at the moment of `requestDevice`
    return _isAvailable();
  },

  /**
   * Web Bluetooth requires a user gesture and shows a chooser; we cannot
   * return a list of nearby devices without the user selecting one. So we
   * surface exactly the device the user picks (one at a time).
   */
  async scan() {
    if (!_isAvailable()) return [];
    try {
      const device = await navigator.bluetooth.requestDevice({
        // Discover by Aurique primary service OR name prefix (firmware variants
        // expose different services; we accept any matching).
        filters: [
          { services: [AURIQUE_PRIMARY_SERVICE] },
          { services: [AURIQUE_AUX_SERVICE] },
          { services: [APOLLO_OTA_SERVICE] },
          { namePrefix: 'Aurique' },
          { namePrefix: 'AUR' },
          { namePrefix: 'BCL' },
        ],
        optionalServices: [
          BATTERY_SERVICE, DEVICE_INFO_SERVICE, HR_SERVICE,
          AURIQUE_PRIMARY_SERVICE, AURIQUE_AUX_SERVICE, APOLLO_OTA_SERVICE,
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
      }];
    } catch (e) {
      // User cancelled chooser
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
      const svc = await c.server.getPrimaryService(BATTERY_SERVICE);
      const ch = await svc.getCharacteristic(BATTERY_CHAR);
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
      const svc = await c.server.getPrimaryService(HR_SERVICE);
      const ch = await svc.getCharacteristic(HR_CHAR);
      // HR is a notify-only characteristic on many devices, so start
      // notifications and read the first value.
      return new Promise(async (resolve) => {
        const handler = (evt) => {
          const dv = evt.target.value;
          const flags = dv.getUint8(0);
          const is16 = flags & 0x01;
          const hr = is16 ? dv.getUint16(1, true) : dv.getUint8(1);
          ch.removeEventListener('characteristicvaluechanged', handler);
          ch.stopNotifications().catch(() => {});
          resolve(hr);
        };
        try {
          await ch.startNotifications();
          ch.addEventListener('characteristicvaluechanged', handler);
          setTimeout(() => {
            ch.removeEventListener('characteristicvaluechanged', handler);
            ch.stopNotifications().catch(() => {});
            resolve(null);
          }, 5000);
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
      const svc = await c.server.getPrimaryService(DEVICE_INFO_SERVICE);
      const ch = await svc.getCharacteristic(FIRMWARE_CHAR);
      const dv = await ch.readValue();
      return new TextDecoder().decode(dv);
    } catch {
      return null;
    }
  },

  async subscribe(deviceId, onFrame) {
    const c = _connections.get(deviceId);
    if (!c) return null;
    try {
      const svc = await c.server.getPrimaryService(AURIQUE_SERVICE);
      const ch = await svc.getCharacteristic(AURIQUE_TX_CHAR);
      await ch.startNotifications();
      const handler = (evt) => {
        const dv = evt.target.value;
        const bytes = [];
        for (let i = 0; i < dv.byteLength; i++) bytes.push(dv.getUint8(i));
        onFrame({ bytes, raw: dv });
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
};

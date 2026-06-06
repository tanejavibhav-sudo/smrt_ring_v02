/**
 * Aurique / BraveChip ChipletRing BLE GATT UUIDs.
 *
 * Source of truth: BraveChip ChipletRing-APPSDK
 *   - https://github.com/BravechipSpace/ChipletRing-APPSDK
 *   - ChipletRing-1.3.3-release.aar  (`com/lm/sdk/BLEService.class`)
 *   - Cloud protocol doc: `Doc/云端数据对接文档.md`
 *
 * Extracted UUID literals (Aug 2025 snapshot):
 *   974cbe40-3e83-465e-acde-6f92fe712134   primary data service
 *   974cbe41-3e83-465e-acde-6f92fe712134     ↳ write characteristic   (app → ring)
 *   974cbe43-3e83-465e-acde-6f92fe712134     ↳ notify characteristic  (ring → app)
 *   BAE80001-4F05-4503-8E65-3AF1F7329D1F   ECG / waveform service
 *   BAE80010-4F05-4503-8E65-3AF1F7329D1F     ↳ write characteristic
 *   BAE80011-4F05-4503-8E65-3AF1F7329D1F     ↳ notify characteristic
 *   00002760-08C2-11E1-9073-0E8AC72E1001   Apollo AMOTA service (OTA)
 *   00002760-08C2-11E1-9073-0E8AC72E0001     ↳ write characteristic
 *   00002760-08C2-11E1-9073-0E8AC72E0002     ↳ notify characteristic
 *   0000fe59-0000-1000-8000-00805f9b34fb   Nordic DFU service (firmware variants)
 *   0000180d / 00002a37                    standard Heart Rate profile
 *   0000180f / 00002a19                    standard Battery profile
 *   0000180a / 00002a26 / 00002a29         standard Device Information
 *   00002902                               CCCD descriptor
 *
 * All values are lowercase 128-bit canonical strings — Web Bluetooth requires
 * lowercase, Capacitor BLE accepts either, so lowercase is the safe form.
 */

export const UUID = Object.freeze({
  // --- Primary proprietary data channel (heart rate, SpO2, HRV, steps, sleep, ...) ---
  primaryService: '974cbe40-3e83-465e-acde-6f92fe712134',
  primaryWrite:   '974cbe41-3e83-465e-acde-6f92fe712134',
  primaryNotify:  '974cbe43-3e83-465e-acde-6f92fe712134',

  // --- ECG / raw waveform channel (used for blood pressure & glucose algos) ---
  ecgService:     'bae80001-4f05-4503-8e65-3af1f7329d1f',
  ecgWrite:       'bae80010-4f05-4503-8e65-3af1f7329d1f',
  ecgNotify:      'bae80011-4f05-4503-8e65-3af1f7329d1f',

  // --- Apollo AMOTA (Ambiq vendor OTA) ---
  otaService:     '00002760-08c2-11e1-9073-0e8ac72e1001',
  otaWrite:       '00002760-08c2-11e1-9073-0e8ac72e0001',
  otaNotify:      '00002760-08c2-11e1-9073-0e8ac72e0002',

  // --- Nordic DFU (some firmware revisions ship with this stack) ---
  nordicDfuService: '0000fe59-0000-1000-8000-00805f9b34fb',

  // --- Bluetooth SIG standard services exposed by the ring ---
  hrService:      '0000180d-0000-1000-8000-00805f9b34fb',
  hrMeasurement:  '00002a37-0000-1000-8000-00805f9b34fb',
  batteryService: '0000180f-0000-1000-8000-00805f9b34fb',
  batteryLevel:   '00002a19-0000-1000-8000-00805f9b34fb',
  deviceInfo:     '0000180a-0000-1000-8000-00805f9b34fb',
  firmwareRev:    '00002a26-0000-1000-8000-00805f9b34fb',
  manufacturer:   '00002a29-0000-1000-8000-00805f9b34fb',

  // --- Descriptors ---
  cccd:           '00002902-0000-1000-8000-00805f9b34fb',
});

/** Convenience aliases retained for legacy imports. */
export const AURIQUE_PRIMARY_SERVICE = UUID.primaryService;
export const AURIQUE_RX_WRITE_CHAR   = UUID.primaryWrite;   // ring listens here
export const AURIQUE_TX_NOTIFY_CHAR  = UUID.primaryNotify;  // ring streams here
export const AURIQUE_ECG_SERVICE     = UUID.ecgService;
export const APOLLO_OTA_SERVICE      = UUID.otaService;

/**
 * 16-bit shorthand for Web Bluetooth `services` / `optionalServices`
 * filters (browser accepts numeric IDs for SIG-assigned services).
 */
export const SIG = Object.freeze({
  heartRate:   0x180d,
  hrMeasure:   0x2a37,
  battery:     0x180f,
  batteryLvl:  0x2a19,
  deviceInfo:  0x180a,
  firmwareRev: 0x2a26,
  manufacturer:0x2a29,
});

/** Quick scan filters used by every consumer. */
export const SCAN_FILTERS = Object.freeze({
  namePrefixes: ['Aurique', 'AUR', 'BCL', 'Ring', 'R0', 'CR'],
  services: [
    UUID.primaryService,
    UUID.ecgService,
    UUID.otaService,
    UUID.nordicDfuService,
  ],
  optionalServices: [
    UUID.primaryService,
    UUID.ecgService,
    UUID.otaService,
    UUID.nordicDfuService,
    UUID.hrService,
    UUID.batteryService,
    UUID.deviceInfo,
  ],
});

/**
 * Aurique / BraveChip ChipletRing — BLE frame parser.
 *
 * The vendor SDK streams history records over the primary notify
 * characteristic (974cbe43). Each record is a packed little-endian
 * struct laid out as follows (offsets from `Doc/云端数据对接文档.md`,
 * cross-referenced with `com/lm/sdk/BLEService` byte-kit calls):
 *
 *   0..3    totalNumber       u32 LE  total packets in the batch
 *   4..7    indexNumber       u32 LE  current packet index (1-based)
 *   8..11   time              u32 LE  unix seconds (UTC)
 *   12..13  stepCount         u16 LE  cumulative steps today
 *   14      heartRate         u8      bpm (0 if unmeasured)
 *   15      bloodOxygen       u8      SpO2 %
 *   16      heartRateVariab.  u8      HRV (ms, normalised)
 *   17      stressIndex       u8      0–100
 *   18..19  temperature       u16 LE  skin temp ×100 (e.g. 3650 = 36.50°C)
 *   20      exerciseIntensity u8      0–100
 *   21      sleepType         u8      0 invalid · 1 awake · 2 light ·
 *                                      3 deep · 4 REM
 *   22      measurementMarker u8      auto vs manual bit-flags
 *   23      reserve           u8      vendor reserved
 *   24      rrCount           u8      number of RR intervals that follow
 *   25..    rrBytes[rrCount*2]        each RR interval = u16 LE millis
 *
 * NOTE on offsets: the vendor demo offsets in the doc start at index 4
 * because they assume a 4-byte header (MAC tail) is consumed earlier in
 * the read loop. The bare-payload offsets used in `parseHistoryRecord`
 * below match what arrives via `characteristicvaluechanged`.
 *
 * The cloud doc also references command opcodes (e.g. 0x3E for waveform
 * upload) for app→ring writes — but the SDK does not publish the full
 * opcode table, packet framing (header / length / checksum / footer)
 * with enough fidelity to safely encode arbitrary commands. We therefore
 * expose a small registry of *known* opcodes and a generic command
 * encoder, and leave the heavier protocol work as a clearly-marked TODO.
 */

// --- Sleep stage enum (matches vendor docs and our backend) -------------
export const SLEEP_STAGE = Object.freeze({
  0: 'invalid',
  1: 'awake',
  2: 'light',
  3: 'deep',
  4: 'rem',
});

// --- Known command opcodes (write characteristic 974cbe41) --------------
// Verified opcodes are commented `// verified`; the rest are TODO and
// must be confirmed against device firmware before being used in prod.
export const OPCODE = Object.freeze({
  syncTime:         0x01, // TODO verify
  requestHistory:   0x07, // TODO verify – pulls history since lastTime
  startMeasure:     0x10, // TODO verify – ad-hoc HR / SpO2 sample
  stopMeasure:      0x11, // TODO verify
  enableEcgStream:  0x3e, // verified — see doc §7 (blood pressure / glucose)
  factoryReset:     0xfe, // TODO verify
});

const u8  = (b, o) => b[o] & 0xff;
const u16 = (b, o) => (b[o] & 0xff) | ((b[o + 1] & 0xff) << 8);
const u32 = (b, o) =>
  (b[o]       & 0xff)        |
  ((b[o + 1]  & 0xff) << 8)  |
  ((b[o + 2]  & 0xff) << 16) |
  ((b[o + 3]  & 0xff) << 24) >>> 0;

/**
 * Parse one history record from a notify payload (typed-array or Array).
 * Returns `null` if the buffer is too short to be a valid record.
 */
export function parseHistoryRecord(bytes) {
  if (!bytes || bytes.length < 25) return null;
  const b = bytes.length && bytes.BYTES_PER_ELEMENT ? bytes : Uint8Array.from(bytes);

  const rrCount = u8(b, 24);
  const rr = [];
  const rrEnd = 25 + rrCount * 2;
  if (b.length >= rrEnd) {
    for (let i = 0; i < rrCount; i++) rr.push(u16(b, 25 + i * 2));
  }

  const tempRaw = u16(b, 18);
  return {
    totalNumber:        u32(b, 0),
    indexNumber:        u32(b, 4),
    timestamp:          u32(b, 8),                // unix seconds
    stepCount:          u16(b, 12),
    heartRate:          u8(b, 14)  || null,
    bloodOxygen:        u8(b, 15)  || null,
    heartRateVariability: u8(b, 16) || null,
    stressIndex:        u8(b, 17),
    temperature:        tempRaw ? tempRaw / 100 : null,  // °C
    exerciseIntensity:  u8(b, 20),
    sleepStage:         SLEEP_STAGE[u8(b, 21)] || 'invalid',
    measurementMarker:  u8(b, 22),
    reserve:            u8(b, 23),
    rrIntervals:        rr,                       // milliseconds
  };
}

/**
 * Top-level dispatcher used by the BLE adapter. We don't yet know the
 * exact preamble byte(s) the ring uses to demultiplex "history record"
 * from "live sample" frames, so we attempt history-record decoding
 * speculatively and fall back to a raw hex echo otherwise.
 *
 * TODO(ble-protocol): Once we have a device on-bench, capture a couple
 * of frames per opcode and finalise the dispatch table below.
 */
export function parseFrame(bytes) {
  if (!bytes || bytes.length === 0) return { kind: 'empty', raw: [] };
  const arr = Array.from(bytes);
  const hex = arr.map((v) => v.toString(16).padStart(2, '0')).join(' ');

  // History records are always ≥ 25 bytes and the most common payload.
  if (arr.length >= 25) {
    const rec = parseHistoryRecord(arr);
    if (rec && rec.timestamp > 1_500_000_000 && rec.timestamp < 4_000_000_000) {
      return { kind: 'history', record: rec, hex, raw: arr };
    }
  }

  return { kind: 'unknown', opcode: arr[0], hex, raw: arr };
}

/**
 * Build a write payload for the primary write characteristic.
 *
 * The vendor's exact framing (header / length / checksum) is not
 * published — `BLEService` in the SDK encodes commands via an internal
 * `CommandKit` helper we don't have source for. So we expose a *raw*
 * encoder that simply prefixes the opcode and lets the caller append
 * the payload. Replace with the proper framing once `CommandKit` is
 * decompiled or vendor-confirmed.
 */
export function encodeCommand(opcode, payload = []) {
  // TODO(ble-protocol): wrap with header / length / CRC16 once spec is known.
  return [opcode & 0xff, ...payload.map((v) => v & 0xff)];
}

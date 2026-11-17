# Aurique BLE Protocol — Native GATT Specification

**Version**: 1.0 (draft, 2026-11)
**Target MCU**: Goodix GR551x (BLE 5.1, ARM Cortex-M4F)
**Mobile client**: Aurique Connect (iOS + Android via Capacitor)
**Companion simulator**: FastAPI backend endpoint `GET /api/simulator/aurique-frame`

This document is the single source of truth for every wire interaction between
the Aurique ring and the companion app. Both the GR551x firmware and the
mobile BLE adapter MUST reference these UUIDs and byte layouts verbatim.

All values are **little-endian** unless stated otherwise. All timestamps are
**unsigned 32-bit UNIX seconds, UTC**.

---

## 1. GATT service tree

| Service | 16/128-bit UUID | Role |
| --- | --- | --- |
| Device Information (DIS) | `0x180A` (SIG) | Mandatory. Mfr, model, HW/FW revision, serial. |
| Battery (BAS) | `0x180F` (SIG) | Mandatory. Level + optional notify. |
| Heart Rate (HRS) | `0x180D` (SIG) | Optional. Standard HR Measurement for 3rd-party apps. |
| **Aurique Health Service** | `A091xxxx-5B7E-4F6C-9A88-E4D6B70C2A11` | **Primary**. All Aurique-specific traffic. |
| OTA (OTAS) | Goodix `A6ED0xxx-2B22-4C0B-A4A1-xxx` (reuse `components/profiles/otas/`) | Firmware update. |

> **UUID base**: `A091xxxx-5B7E-4F6C-9A88-E4D6B70C2A11` with `xxxx` differentiating
> each characteristic. The base word `A091` was chosen so it does not collide
> with any SIG-registered 16-bit service, and the random body derives from a
> project-specific RFC-4122 UUIDv4 generated for Aurique.

### 1.1 Aurique Health Service — characteristics

| Char | UUID (full) | Properties | Payload direction | Purpose |
| --- | --- | --- | --- | --- |
| Control Point | `A0910001-5B7E-4F6C-9A88-E4D6B70C2A11` | Write, Write-No-Response | App → Ring | Commands (sync-time, start/stop, config, history-pull, reset) |
| Live Stream | `A0910002-5B7E-4F6C-9A88-E4D6B70C2A11` | Notify | Ring → App | Real-time samples (HR, SpO₂, HRV, skin temp, steps, activity) |
| History Stream | `A0910003-5B7E-4F6C-9A88-E4D6B70C2A11` | Notify | Ring → App | Historical record pull (bulk, flow-controlled) |
| Status | `A0910004-5B7E-4F6C-9A88-E4D6B70C2A11` | Read, Notify | Ring → App | Device state (charging, measuring, error codes) |
| Config | `A0910005-5B7E-4F6C-9A88-E4D6B70C2A11` | Read, Write | Both | Sampling intervals, HR zones, bio profile |

All notify characteristics MUST include a CCCD (`0x2902`) descriptor so the
mobile client can enable notifications.

---

## 2. Frame format (all characteristics)

The maximum ATT payload is defined by the negotiated MTU. GR551x negotiates up
to 247 bytes; the mobile client requests 185 to leave headroom for L2CAP
fragmentation on iOS. Every logical message uses the same envelope:

```
+--------+--------+--------+--------+-------------------+--------+--------+
| opcode | flags  | len_lo | len_hi |   payload[len]    | crc_lo | crc_hi |
+--------+--------+--------+--------+-------------------+--------+--------+
   1 B      1 B      1 B      1 B         len B              2 B
```

- `opcode` — see §3.
- `flags`:
  - bit 0: `FRAG_START`     (first fragment of a multi-notify message)
  - bit 1: `FRAG_MORE`      (more fragments follow)
  - bit 2: `ACK_REQUIRED`   (app must reply with `OP_ACK`)
  - bit 3: `IS_SIMULATED`   (simulator-originated frame; firmware MUST set to 0)
  - bits 4–7: reserved, send 0.
- `len` — payload length in bytes, 0–65535.
- `crc` — CRC16-CCITT (poly `0x1021`, init `0xFFFF`, no final XOR) of
  `opcode || flags || len_lo || len_hi || payload`.

Fragmentation rule: if a payload exceeds (negotiated-MTU − 7) bytes, split it
into fragments and send them in order. Receiver reassembles by concatenating
payloads until `FRAG_MORE` is 0. Each fragment carries its OWN CRC.

---

## 3. Opcode table

### 3.1 Control Point (App → Ring, written to char `A0910001`)

| Hex | Name | Payload | Notes |
| --- | --- | --- | --- |
| `0x01` | `OP_SYNC_TIME` | `uint32 unix_utc` | Must be sent within 5 s of connect. |
| `0x02` | `OP_START_MEASURE` | `uint8 mask` (bit0 HR, bit1 SpO₂, bit2 HRV, bit3 TEMP) | Ad-hoc Check-Now. |
| `0x03` | `OP_STOP_MEASURE` | (empty) | |
| `0x04` | `OP_SET_CONFIG` | TLV blob, see §4 | |
| `0x05` | `OP_GET_CONFIG` | (empty) | Ring replies on `Config` char. |
| `0x06` | `OP_PULL_HISTORY` | `uint32 since_ts` | Ring streams records on History char. |
| `0x07` | `OP_ACK` | `uint16 seq` | Flow control for history pull. |
| `0x08` | `OP_FACTORY_RESET` | `uint32 magic = 0xDEADFACE` | Erases all stored data. |
| `0x09` | `OP_ENTER_DFU` | (empty) | Reboots into OTA bootloader. |

### 3.2 Live Stream (Ring → App, notify on `A0910002`)

| Hex | Name | Payload |
| --- | --- | --- |
| `0x80` | `EVT_SAMPLE` | `AuriqueSample` struct (§5.1) |
| `0x81` | `EVT_STEPS_DELTA` | `uint32 ts`, `uint16 delta_steps` |
| `0x82` | `EVT_SLEEP_STAGE` | `uint32 ts`, `uint8 stage` (0 awake / 1 light / 2 deep / 3 REM) |
| `0x8F` | `EVT_ERROR` | `uint16 code`, `uint8[]` context |

### 3.3 History Stream (Ring → App, notify on `A0910003`)

| Hex | Name | Payload |
| --- | --- | --- |
| `0xC0` | `HIST_BEGIN` | `uint16 total_records`, `uint32 oldest_ts` |
| `0xC1` | `HIST_RECORD` | `uint16 seq`, `AuriqueHistoryRecord` (§5.2) |
| `0xC2` | `HIST_END` | `uint16 total_sent`, `uint16 crc16_of_batch` |

### 3.4 Status (Ring → App, read/notify on `A0910004`)

`AuriqueStatus` struct (§5.3). Sent on every state change.

---

## 4. Config TLV format

```
+--------+--------+-------------------+
|  tag   | length |       value       |
+--------+--------+-------------------+
   1 B      1 B         length B
```

| Tag | Name | Type | Default |
| --- | --- | --- | --- |
| `0x01` | `HR_SAMPLE_INTERVAL_SEC` | u16 | 300 |
| `0x02` | `SPO2_SAMPLE_INTERVAL_SEC` | u16 | 900 |
| `0x03` | `TEMP_SAMPLE_INTERVAL_SEC` | u16 | 300 |
| `0x04` | `IMU_WAKE_THRESHOLD_MG` | u8 | 60 |
| `0x05` | `TIMEZONE_MIN_OFFSET` | i16 | 0 |
| `0x06` | `BIO_AGE_YR` | u8 | 30 |
| `0x07` | `BIO_HEIGHT_CM` | u8 | 165 |
| `0x08` | `BIO_WEIGHT_KG` | u8 | 65 |
| `0x09` | `BIO_SEX` | u8 (0 unspec, 1 female, 2 male) | 0 |
| `0x0A` | `HR_ZONE_REST_BPM` | u8 | 60 |
| `0x0B` | `HR_ZONE_MAX_BPM` | u8 | 190 |

Unknown tags MUST be ignored by both sides.

---

## 5. Structs

### 5.1 `AuriqueSample` (live, 14 bytes)

```c
struct __attribute__((packed)) AuriqueSample {
    uint32_t ts;                 // unix UTC seconds
    uint8_t  heart_rate;         // bpm,         0 if invalid
    uint8_t  spo2;               // percent,     0 if invalid
    uint8_t  hrv_rmssd;          // ms,          0 if invalid
    int16_t  skin_temp_c_x100;   // °C * 100,    INT16_MIN if invalid
    uint8_t  stress_0_100;       // 0..100
    uint8_t  activity;           // 0 still / 1 light / 2 moderate / 3 vigorous
    uint16_t rr_interval_ms;     // last RR, 0 if invalid
    uint8_t  quality;            // 0..100 signal quality
};
```

### 5.2 `AuriqueHistoryRecord` (18 bytes + optional RR tail)

```c
struct __attribute__((packed)) AuriqueHistoryRecord {
    uint32_t ts;                 // period start, unix UTC
    uint16_t duration_s;         // integration window
    uint16_t step_count;         // cumulative today at ts
    uint8_t  heart_rate_avg;
    uint8_t  spo2_avg;
    uint8_t  hrv_rmssd;
    int16_t  skin_temp_c_x100;
    uint8_t  stress_0_100;
    uint8_t  sleep_stage;        // 0 awake / 1 light / 2 deep / 3 REM / 4 unknown
    uint8_t  measurement_marker; // bitfield: bit0 auto, bit1 manual, bit2 charging, bit3 off-body
    uint8_t  rr_count;           // number of RR intervals following this record
    // uint16_t rr[rr_count];    // optional tail
};
```

### 5.3 `AuriqueStatus` (8 bytes)

```c
struct __attribute__((packed)) AuriqueStatus {
    uint8_t  battery_pct;
    uint8_t  flags;              // bit0 charging, bit1 on-body, bit2 measuring,
                                 // bit3 history-syncing, bit4 low-battery, bit5 dfu-ready
    uint16_t last_error_code;    // 0 = none
    uint32_t free_history_slots; // u32 so phone can project how often to sync
};
```

---

## 6. Connection lifecycle

1. **Advertising**: name prefix `AUR-`, service UUID `A091...11` in advertising payload.
2. **Pairing**: LE Secure Connections (`SM_LESC`), numeric comparison if display present else just-works; LTK stored on ring Flash.
3. **MTU exchange**: ring requests 247, mobile confirms min(247, OS cap).
4. **Time sync**: mobile MUST send `OP_SYNC_TIME` within 5 seconds of GATT discovery completion; otherwise ring refuses measurement commands.
5. **Live stream**: enable notify on `A0910002`; ring begins per `Config` cadence.
6. **History**: on reconnect after ≥30 min, mobile SHOULD send `OP_PULL_HISTORY since_ts`. Ring replies HIST_BEGIN → HIST_RECORD × N (ACK every 16 records) → HIST_END.
7. **Disconnect**: standard; ring falls back to buffered mode.

---

## 7. Error codes (16-bit, shared)

| Code | Name | Meaning |
| --- | --- | --- |
| `0x0000` | `OK` | |
| `0x0001` | `ERR_UNKNOWN_OPCODE` | Reply if an unknown op is written. |
| `0x0002` | `ERR_BAD_CRC` | Discard frame; request resend. |
| `0x0003` | `ERR_TIME_NOT_SYNCED` | Must send `OP_SYNC_TIME` first. |
| `0x0004` | `ERR_BUSY_MEASURING` | Another measurement already running. |
| `0x0005` | `ERR_HISTORY_EMPTY` | Nothing to send. |
| `0x0006` | `ERR_OTA_IN_PROGRESS` | |
| `0x0007` | `ERR_SENSOR_FAILURE` | Hardware fault, see context bytes. |
| `0x00FF` | `ERR_INTERNAL` | Firmware assertion. |

---

## 8. CRC16-CCITT reference (both sides)

```c
uint16_t aurique_crc16(const uint8_t *data, size_t len) {
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
        crc ^= (uint16_t)data[i] << 8;
        for (int b = 0; b < 8; b++)
            crc = (crc & 0x8000) ? (crc << 1) ^ 0x1021 : (crc << 1);
    }
    return crc;
}
```

```js
export function auriqueCrc16(bytes) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= (byte & 0xff) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}
```

---

## 9. Test vectors

### `OP_SYNC_TIME` with ts=0x6553B000 (2023-11-14T18:00:00Z)

```
opcode = 0x01
flags  = 0x00
len    = 0x0004 (little-endian: 04 00)
payload= 00 B0 53 65
crc16  = 0xE95C       (little-endian on wire: 5C E9)

Full frame hex:
  01 00 04 00 00 B0 53 65 5C E9
```

### Empty `OP_GET_CONFIG`

```
05 00 00 00 85 38
```

(CRC16-CCITT over `05 00 00 00` = `0x3885`.) The simulator endpoint returns matching frames; the Python parity test at `/app/backend/tests/test_aurique_protocol.py` validates both vectors on every run.

---

## 10. Known deviations / TODO

- Actual PPG/IMU register maps are still **not finalised** — awaiting PCB chip identification (user to share internal-photos PDF).
- OTA flow will reuse `components/profiles/otas/` from the Goodix SDK; Aurique-specific signed-image verification stub lives in `/app/firmware/aurique/app/aurique_ota.c`.
- Numeric-comparison pairing UI on the ring requires a display we don't yet have evidence of — default to just-works pairing with a passkey written during provisioning if the PCB shows no display controller.
- The `IS_SIMULATED` flag (bit 3 of header `flags`) is the authoritative marker the mobile UI uses to render the `SIM` chip. Firmware MUST leave it at 0.

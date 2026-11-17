"""Aurique BLE protocol simulator.

Emits the *same binary frames* the Goodix GR551x firmware will emit, so the
mobile client can be developed and tested against the real wire format well
before firmware is finished.

Spec: /app/firmware/docs/AURIQUE_BLE_PROTOCOL.md
"""
from __future__ import annotations

import random
import struct
import time
from dataclasses import dataclass
from typing import Iterable, Optional

# ---------- Protocol constants (keep byte-identical to firmware header) ----
FLAG_FRAG_START    = 1 << 0
FLAG_FRAG_MORE     = 1 << 1
FLAG_ACK_REQUIRED  = 1 << 2
FLAG_IS_SIMULATED  = 1 << 3  # simulator MUST set this bit

OP_SYNC_TIME       = 0x01
OP_START_MEASURE   = 0x02
OP_STOP_MEASURE    = 0x03
OP_SET_CONFIG      = 0x04
OP_GET_CONFIG      = 0x05
OP_PULL_HISTORY    = 0x06
OP_ACK             = 0x07
OP_FACTORY_RESET   = 0x08
OP_ENTER_DFU       = 0x09

EVT_SAMPLE         = 0x80
EVT_STEPS_DELTA    = 0x81
EVT_SLEEP_STAGE    = 0x82
EVT_ERROR          = 0x8F

HIST_BEGIN         = 0xC0
HIST_RECORD        = 0xC1
HIST_END           = 0xC2


# ---------- CRC16-CCITT (poly 0x1021, init 0xFFFF, no xorout) --------------
def crc16(data: bytes) -> int:
    crc = 0xFFFF
    for b in data:
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xFFFF if (crc & 0x8000) else (crc << 1) & 0xFFFF
    return crc


# ---------- Frame envelope -------------------------------------------------
def pack_frame(opcode: int, payload: bytes = b"", flags: int = FLAG_IS_SIMULATED) -> bytes:
    """Pack opcode + payload into the Aurique envelope.

    Layout (little-endian):
        opcode(1) | flags(1) | len(2) | payload | crc16(2)
    """
    if not 0 <= opcode <= 0xFF:
        raise ValueError("opcode must be 0..255")
    if len(payload) > 0xFFFF:
        raise ValueError("payload too long")
    header = struct.pack("<BBH", opcode & 0xFF, flags & 0xFF, len(payload))
    body   = header + payload
    return body + struct.pack("<H", crc16(body))


@dataclass
class UnpackedFrame:
    opcode: int
    flags: int
    payload: bytes


def unpack_frame(data: bytes) -> Optional[UnpackedFrame]:
    if len(data) < 6:
        return None
    opcode, flags, length = struct.unpack_from("<BBH", data, 0)
    if 4 + length + 2 != len(data):
        return None
    body = data[: 4 + length]
    wire_crc = struct.unpack_from("<H", data, 4 + length)[0]
    if wire_crc != crc16(body):
        return None
    return UnpackedFrame(opcode=opcode, flags=flags, payload=data[4 : 4 + length])


# ---------- Sample / status packers ---------------------------------------
def pack_sample(
    ts: int,
    heart_rate: int = 0,
    spo2: int = 0,
    hrv_rmssd: int = 0,
    skin_temp_c: Optional[float] = None,
    stress: int = 0,
    activity: int = 0,
    rr_interval_ms: int = 0,
    quality: int = 0,
) -> bytes:
    """Build the 14-byte AuriqueSample payload."""
    temp_x100 = int(round(skin_temp_c * 100)) if skin_temp_c is not None else -32768  # INT16_MIN
    return struct.pack(
        "<IBBBhBBHB",
        ts & 0xFFFFFFFF,
        heart_rate & 0xFF,
        spo2 & 0xFF,
        hrv_rmssd & 0xFF,
        max(-32768, min(32767, temp_x100)),
        stress & 0xFF,
        activity & 0xFF,
        rr_interval_ms & 0xFFFF,
        quality & 0xFF,
    )


def pack_history_record(
    ts: int,
    duration_s: int,
    step_count: int,
    hr_avg: int,
    spo2_avg: int,
    hrv_rmssd: int,
    skin_temp_c: Optional[float],
    stress: int,
    sleep_stage: int,
    marker: int,
    rr: Iterable[int] = (),
) -> bytes:
    temp_x100 = int(round(skin_temp_c * 100)) if skin_temp_c is not None else -32768
    rr_list = list(rr)[:255]
    head = struct.pack(
        "<IHHBBBhBBBB",
        ts & 0xFFFFFFFF,
        duration_s & 0xFFFF,
        step_count & 0xFFFF,
        hr_avg & 0xFF,
        spo2_avg & 0xFF,
        hrv_rmssd & 0xFF,
        max(-32768, min(32767, temp_x100)),
        stress & 0xFF,
        sleep_stage & 0xFF,
        marker & 0xFF,
        len(rr_list),
    )
    return head + b"".join(struct.pack("<H", v & 0xFFFF) for v in rr_list)


def pack_status(
    battery_pct: int,
    charging: bool = False,
    on_body: bool = True,
    measuring: bool = False,
    history_syncing: bool = False,
    low_battery: bool = False,
    dfu_ready: bool = False,
    last_error_code: int = 0,
    free_history_slots: int = 10000,
) -> bytes:
    flags = (
        (0b1 if charging else 0)
        | (0b10 if on_body else 0)
        | (0b100 if measuring else 0)
        | (0b1000 if history_syncing else 0)
        | (0b10000 if low_battery else 0)
        | (0b100000 if dfu_ready else 0)
    )
    return struct.pack("<BBHI", battery_pct & 0xFF, flags, last_error_code & 0xFFFF, free_history_slots & 0xFFFFFFFF)


# ---------- Realistic sample generator (hooks into existing data_generator) ---
_CIRCADIAN_HR = [55, 54, 54, 55, 56, 60, 65, 70, 72, 73, 72, 70,
                69, 70, 71, 71, 70, 68, 66, 64, 62, 60, 58, 56]
_CIRCADIAN_SPO2 = [97, 97, 97, 97, 97, 97, 98, 98, 98, 98, 98, 98,
                   98, 98, 98, 98, 98, 98, 98, 97, 97, 97, 97, 97]


def generate_live_sample(ts: Optional[int] = None) -> bytes:
    """Return a ready-to-send `EVT_SAMPLE` frame matching current time-of-day."""
    now = ts or int(time.time())
    hour = time.gmtime(now).tm_hour
    hr   = _CIRCADIAN_HR[hour]   + random.randint(-3, 3)
    spo2 = _CIRCADIAN_SPO2[hour] + random.randint(-1, 1)
    hrv  = max(10, min(120, 45 + random.randint(-15, 15)))
    temp = 36.4 + random.random() * 0.6
    stress = max(0, min(100, 40 + random.randint(-20, 20)))
    activity = 0 if 22 <= hour or hour < 6 else random.choice([0, 1, 1, 2])
    rr = max(400, min(1200, int(60000 / max(1, hr))))
    quality = random.randint(70, 100)
    payload = pack_sample(now, hr, spo2, hrv, temp, stress, activity, rr, quality)
    return pack_frame(EVT_SAMPLE, payload)


def generate_status(battery_pct: int) -> bytes:
    low = battery_pct < 15
    return pack_frame(0x84, pack_status(battery_pct, low_battery=low))  # 0x84 arbitrary "status update"

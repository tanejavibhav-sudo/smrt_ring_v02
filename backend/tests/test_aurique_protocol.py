"""Parity tests for the Aurique protocol packer.

Validates the exact test vectors documented in
/app/firmware/docs/AURIQUE_BLE_PROTOCOL.md §9. These vectors are shared
between the firmware, the backend simulator, and the mobile parser — if any
of them drifts, this test fails.

Run:  python -m pytest -q backend/tests/test_aurique_protocol.py
   or: python backend/tests/test_aurique_protocol.py
"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from aurique_simulator import (  # noqa: E402
    crc16,
    pack_frame,
    unpack_frame,
    FLAG_IS_SIMULATED,
    OP_SYNC_TIME,
    OP_GET_CONFIG,
)


def _check(label: str, cond: bool) -> None:
    status = "OK  " if cond else "FAIL"
    print(f"[{status}] {label}")
    if not cond:
        raise SystemExit(1)


def test_crc16_known_vector() -> None:
    # CRC16-CCITT (poly 0x1021, init 0xFFFF, no xorout) of '123456789' is 0x29B1
    _check("CRC16 reference '123456789' = 0x29B1", crc16(b"123456789") == 0x29B1)


def test_sync_time_vector() -> None:
    """Spec §9: ts = 0x6553B000 -> 01 00 04 00 00 B0 53 65 5C E9 (IS_SIMULATED=0)."""
    payload = (0x6553B000).to_bytes(4, "little")
    # Firmware flags = 0 (not simulated)
    frame = pack_frame(OP_SYNC_TIME, payload, flags=0)
    expected = bytes.fromhex("01 00 04 00 00 B0 53 65 5C E9".replace(" ", ""))
    _check(f"OP_SYNC_TIME vector matches spec ({frame.hex()} == {expected.hex()})",
           frame == expected)


def test_get_config_empty_vector() -> None:
    """Spec §9: Empty OP_GET_CONFIG -> 05 00 00 00 85 38"""
    frame = pack_frame(OP_GET_CONFIG, b"", flags=0)
    expected = bytes.fromhex("05 00 00 00 85 38".replace(" ", ""))
    _check(f"OP_GET_CONFIG vector matches spec ({frame.hex()} == {expected.hex()})",
           frame == expected)


def test_roundtrip_sample() -> None:
    from aurique_simulator import generate_live_sample
    frame = generate_live_sample(ts=0x6553B000)
    parsed = unpack_frame(frame)
    _check("EVT_SAMPLE unpacks cleanly", parsed is not None)
    _check("Simulator sets IS_SIMULATED flag", bool(parsed.flags & FLAG_IS_SIMULATED))
    _check("EVT_SAMPLE payload is 14 bytes", len(parsed.payload) == 14)


def test_bad_crc_rejected() -> None:
    frame = pack_frame(OP_SYNC_TIME, b"\x00\xB0\x53\x65", flags=0)
    corrupted = bytearray(frame)
    corrupted[-1] ^= 0xFF
    _check("Corrupted CRC is rejected", unpack_frame(bytes(corrupted)) is None)


if __name__ == "__main__":
    test_crc16_known_vector()
    test_sync_time_vector()
    test_get_config_empty_vector()
    test_roundtrip_sample()
    test_bad_crc_rejected()
    print("\nAll parity tests passed.")

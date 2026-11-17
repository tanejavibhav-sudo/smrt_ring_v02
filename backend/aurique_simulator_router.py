"""Aurique protocol simulator router."""
from __future__ import annotations

import base64
import time
from typing import Optional

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

from aurique_simulator import (
    generate_live_sample,
    pack_frame,
    unpack_frame,
    EVT_SAMPLE,
    FLAG_IS_SIMULATED,
    crc16,
)

sim_router = APIRouter(prefix="/simulator", tags=["simulator"])


class FrameResponse(BaseModel):
    opcode: int = Field(..., description="Aurique opcode")
    flags: int = Field(..., description="Frame flags (bit3 = IS_SIMULATED)")
    length: int
    payload_hex: str
    crc16: int
    frame_hex: str
    frame_b64: str
    source: str = "simulator"  # mobile UI uses this to render the SIM badge


def _to_response(frame: bytes) -> FrameResponse:
    parsed = unpack_frame(frame)
    assert parsed is not None, "generated frame failed its own CRC check"
    return FrameResponse(
        opcode=parsed.opcode,
        flags=parsed.flags,
        length=len(parsed.payload),
        payload_hex=parsed.payload.hex(),
        crc16=crc16(frame[:-2]),
        frame_hex=frame.hex(),
        frame_b64=base64.b64encode(frame).decode("ascii"),
    )


@sim_router.get("/aurique-frame", response_model=FrameResponse)
async def aurique_frame(
    opcode: Optional[str] = Query(
        None,
        description="Hex opcode (e.g. '80' for EVT_SAMPLE). Defaults to a live sample.",
    ),
    ts: Optional[int] = Query(None, description="Override unix-ts for live sample"),
):
    """Return one Aurique protocol frame.

    This endpoint is what the mobile app and automated tests call when they
    want to exercise the protocol decoder without needing a physical ring.
    Every frame is marked `IS_SIMULATED` (header `flags` bit 3).
    """
    if opcode is None or int(opcode, 16) == EVT_SAMPLE:
        return _to_response(generate_live_sample(ts))

    op = int(opcode, 16) & 0xFF
    return _to_response(pack_frame(op, b"", FLAG_IS_SIMULATED))


@sim_router.get("/aurique-frames", response_model=list[FrameResponse])
async def aurique_frames(
    count: int = Query(10, ge=1, le=200),
    spacing_s: int = Query(60, ge=1, le=3600),
):
    """Return a burst of live-sample frames stepped by `spacing_s` seconds."""
    now = int(time.time())
    return [_to_response(generate_live_sample(now - (count - 1 - i) * spacing_s)) for i in range(count)]

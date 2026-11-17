/**
 *****************************************************************************************
 * @file  aurique_frame.c
 * @brief Pack / unpack Aurique protocol frames + CRC16-CCITT.
 *****************************************************************************************
 */
#include <string.h>
#include "aurique_frame.h"

uint16_t aurique_crc16(const uint8_t *data, size_t len)
{
    uint16_t crc = 0xFFFF;
    for (size_t i = 0; i < len; i++) {
        crc ^= (uint16_t)data[i] << 8;
        for (int b = 0; b < 8; b++) {
            crc = (crc & 0x8000) ? (uint16_t)((crc << 1) ^ 0x1021)
                                 : (uint16_t)(crc << 1);
        }
    }
    return crc;
}

ssize_t aurique_frame_pack(uint8_t opcode,
                           uint8_t flags,
                           const uint8_t *payload,
                           size_t payload_len,
                           uint8_t *out,
                           size_t out_cap)
{
    const size_t total = 4 + payload_len + 2;
    if (out == NULL || out_cap < total || payload_len > 0xFFFFu) return -1;

    out[0] = opcode;
    out[1] = flags;
    out[2] = (uint8_t)(payload_len & 0xFF);
    out[3] = (uint8_t)((payload_len >> 8) & 0xFF);
    if (payload_len > 0 && payload != NULL) {
        memcpy(&out[4], payload, payload_len);
    }

    uint16_t crc = aurique_crc16(out, 4 + payload_len);
    out[4 + payload_len]     = (uint8_t)(crc & 0xFF);
    out[4 + payload_len + 1] = (uint8_t)((crc >> 8) & 0xFF);
    return (ssize_t)total;
}

bool aurique_frame_unpack(const uint8_t *in,
                          size_t in_len,
                          aurique_frame_t *out)
{
    if (in == NULL || out == NULL || in_len < 6) return false;
    const uint16_t payload_len = (uint16_t)in[2] | ((uint16_t)in[3] << 8);
    if ((size_t)(4 + payload_len + 2) != in_len) return false;

    const uint16_t crc_calc = aurique_crc16(in, 4 + payload_len);
    const uint16_t crc_wire = (uint16_t)in[4 + payload_len]
                            | ((uint16_t)in[4 + payload_len + 1] << 8);
    if (crc_calc != crc_wire) return false;

    out->opcode      = in[0];
    out->flags       = in[1];
    out->payload     = &in[4];
    out->payload_len = payload_len;
    return true;
}

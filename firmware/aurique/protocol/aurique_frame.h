#ifndef AURIQUE_FRAME_H__
#define AURIQUE_FRAME_H__

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include <sys/types.h>  /* ssize_t */

typedef struct {
    uint8_t        opcode;
    uint8_t        flags;
    const uint8_t *payload;
    uint16_t       payload_len;
} aurique_frame_t;

uint16_t aurique_crc16(const uint8_t *data, size_t len);

ssize_t  aurique_frame_pack(uint8_t opcode, uint8_t flags,
                            const uint8_t *payload, size_t payload_len,
                            uint8_t *out, size_t out_cap);

bool     aurique_frame_unpack(const uint8_t *in, size_t in_len,
                              aurique_frame_t *out);

#endif /* AURIQUE_FRAME_H__ */

/**
 *****************************************************************************************
 * @file  aurique_opcodes.h
 * @brief Shared opcode / struct definitions for the Aurique BLE protocol.
 *
 * This header MUST stay byte-identical (in field layout) with the mobile
 * decoder at /app/frontend/src/lib/ble/aurique_protocol.js and the backend
 * simulator at /app/backend/aurique_simulator.py.
 *
 * Protocol spec: /app/firmware/docs/AURIQUE_BLE_PROTOCOL.md
 *****************************************************************************************
 */
#ifndef AURIQUE_OPCODES_H__
#define AURIQUE_OPCODES_H__

#include <stdint.h>

/* Frame header flags (bitfield). */
#define AURIQUE_FLAG_FRAG_START    (1u << 0)
#define AURIQUE_FLAG_FRAG_MORE     (1u << 1)
#define AURIQUE_FLAG_ACK_REQUIRED  (1u << 2)
#define AURIQUE_FLAG_IS_SIMULATED  (1u << 3)   /* Firmware MUST leave at 0. */

/* Control-point opcodes (app → ring). */
#define AURIQUE_OP_SYNC_TIME       0x01
#define AURIQUE_OP_START_MEASURE   0x02
#define AURIQUE_OP_STOP_MEASURE    0x03
#define AURIQUE_OP_SET_CONFIG      0x04
#define AURIQUE_OP_GET_CONFIG      0x05
#define AURIQUE_OP_PULL_HISTORY    0x06
#define AURIQUE_OP_ACK             0x07
#define AURIQUE_OP_FACTORY_RESET   0x08
#define AURIQUE_OP_ENTER_DFU       0x09
#define AURIQUE_FACTORY_RESET_MAGIC 0xDEADFACEu

/* Live-stream events (ring → app). */
#define AURIQUE_EVT_SAMPLE         0x80
#define AURIQUE_EVT_STEPS_DELTA    0x81
#define AURIQUE_EVT_SLEEP_STAGE    0x82
#define AURIQUE_EVT_ERROR          0x8F

/* History-stream events. */
#define AURIQUE_HIST_BEGIN         0xC0
#define AURIQUE_HIST_RECORD        0xC1
#define AURIQUE_HIST_END           0xC2

/* Error codes. */
#define AURIQUE_ERR_OK                   0x0000
#define AURIQUE_ERR_UNKNOWN_OPCODE       0x0001
#define AURIQUE_ERR_BAD_CRC              0x0002
#define AURIQUE_ERR_TIME_NOT_SYNCED      0x0003
#define AURIQUE_ERR_BUSY_MEASURING       0x0004
#define AURIQUE_ERR_HISTORY_EMPTY        0x0005
#define AURIQUE_ERR_OTA_IN_PROGRESS      0x0006
#define AURIQUE_ERR_SENSOR_FAILURE       0x0007
#define AURIQUE_ERR_INTERNAL             0x00FF

/* Live-sample payload. 14 bytes on the wire. */
typedef struct __attribute__((packed)) {
    uint32_t ts;
    uint8_t  heart_rate;
    uint8_t  spo2;
    uint8_t  hrv_rmssd;
    int16_t  skin_temp_c_x100;
    uint8_t  stress_0_100;
    uint8_t  activity;
    uint16_t rr_interval_ms;
    uint8_t  quality;
} aurique_sample_t;

/* Historical record (18 bytes + optional RR tail). */
typedef struct __attribute__((packed)) {
    uint32_t ts;
    uint16_t duration_s;
    uint16_t step_count;
    uint8_t  heart_rate_avg;
    uint8_t  spo2_avg;
    uint8_t  hrv_rmssd;
    int16_t  skin_temp_c_x100;
    uint8_t  stress_0_100;
    uint8_t  sleep_stage;
    uint8_t  measurement_marker;
    uint8_t  rr_count;
    /* uint16_t rr[rr_count];  // optional tail */
} aurique_history_record_t;

/* Device status (8 bytes). */
typedef struct __attribute__((packed)) {
    uint8_t  battery_pct;
    uint8_t  flags;
    uint16_t last_error_code;
    uint32_t free_history_slots;
} aurique_status_t;

#endif /* AURIQUE_OPCODES_H__ */

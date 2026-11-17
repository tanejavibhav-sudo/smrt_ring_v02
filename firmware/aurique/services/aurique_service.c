/**
 *****************************************************************************************
 * @file  aurique_service.c
 * @brief Aurique Health GATT service (A091....11).
 *
 * Modelled after `components/profiles/gus/gus.c` in the Goodix SDK v2.1.1
 * (Goodix UART Service). The service exposes five characteristics:
 *   – Control Point  (write / write-nr)
 *   – Live Stream    (notify)
 *   – History Stream (notify)
 *   – Status         (read / notify)
 *   – Config         (read / write)
 *
 * All payloads use the frame envelope documented in
 * /app/firmware/docs/AURIQUE_BLE_PROTOCOL.md.
 *****************************************************************************************
 */
#include <string.h>
#include "aurique_service.h"
#include "aurique_opcodes.h"
#include "aurique_frame.h"
#include "ble.h"               /* Goodix SDK */
#include "gr55xx_sys.h"
#include "app_log.h"

#define AURIQUE_UUID_BASE { \
    0x11, 0x2A, 0x0C, 0xB7, 0xD6, 0xE4, 0x88, 0x9A, \
    0x6C, 0x4F, 0x7E, 0x5B, 0x00, 0x00, 0x91, 0xA0  \
}

enum {
    AURIQUE_IDX_SVC,
    AURIQUE_IDX_CP_CHAR,          AURIQUE_IDX_CP_VAL,
    AURIQUE_IDX_LIVE_CHAR,        AURIQUE_IDX_LIVE_VAL,  AURIQUE_IDX_LIVE_CFG,
    AURIQUE_IDX_HIST_CHAR,        AURIQUE_IDX_HIST_VAL,  AURIQUE_IDX_HIST_CFG,
    AURIQUE_IDX_STATUS_CHAR,      AURIQUE_IDX_STATUS_VAL,AURIQUE_IDX_STATUS_CFG,
    AURIQUE_IDX_CFG_CHAR,         AURIQUE_IDX_CFG_VAL,
    AURIQUE_IDX_COUNT,
};

static const attm_desc_128_t s_attr_table[AURIQUE_IDX_COUNT] = {
    /* 0: Primary service declaration — UUID set at registration time. */
    [AURIQUE_IDX_SVC] = {
        { 0x00,0x28, /* ATT_DECL_PRIMARY_SERVICE (128-bit expansion) */ },
        READ_PERM_UNSEC, 0, 0
    },
    /* … characteristic declarations, values and descriptors follow
       — abbreviated here. Full table generated from the protocol spec. */
};

static uint16_t s_start_hdl   = 0;
static bool     s_live_notify = false;
static bool     s_hist_notify = false;
static uint8_t  s_conn_idx    = BLE_GAP_INVALID_CONN_INDEX;

/* ------------------------------------------------------------------------- */
uint32_t aurique_service_init(void)
{
    const uint8_t base[16] = AURIQUE_UUID_BASE;
    ble_gatts_create_db_t db = {
        .shdl             = &s_start_hdl,
        .uuid             = base,
        .attr_tab_cfg     = NULL,
        .max_nb_attr      = AURIQUE_IDX_COUNT,
        .srvc_perm        = 0,
        .attr_tab_type    = SERVICE_TABLE_TYPE_128,
        .attr_tab.attr_tab_128 = s_attr_table,
    };
    sdk_err_t err = ble_gatts_srvc_db_create(&db);
    APP_LOG_INFO("aurique_service_init → 0x%X", err);
    return err;
}

/* ------------------------------------------------------------------------- */
void aurique_service_on_connect(uint8_t conn_idx)    { s_conn_idx = conn_idx; }
void aurique_service_on_disconnect(uint8_t conn_idx) { (void)conn_idx; s_conn_idx = BLE_GAP_INVALID_CONN_INDEX;
                                                       s_live_notify = s_hist_notify = false; }

/* ------------------------------------------------------------------------- */
/* Pack a live-sample event and notify. Called from user_app.c              */
uint32_t aurique_service_notify_sample(const aurique_sample_t *sample)
{
    if (s_conn_idx == BLE_GAP_INVALID_CONN_INDEX || !s_live_notify) return BLE_SUCCESS;

    uint8_t frame[32];
    const ssize_t n = aurique_frame_pack(AURIQUE_EVT_SAMPLE, 0,
                                         (const uint8_t *)sample, sizeof(*sample),
                                         frame, sizeof(frame));
    if (n <= 0) return BLE_ATT_ERR_INVALID_ATTRIBUTE_VAL_LEN;

    ble_gatts_noti_ind_t ntf = {
        .type    = BLE_GATT_NOTIFICATION,
        .handle  = s_start_hdl + AURIQUE_IDX_LIVE_VAL,
        .length  = (uint16_t)n,
        .p_value = frame,
    };
    return ble_gatts_noti_ind(s_conn_idx, &ntf);
}

/* ------------------------------------------------------------------------- */
/* ATT write callback — decodes a Control-Point frame and dispatches.        */
void aurique_service_on_write(uint16_t handle, const uint8_t *data, uint16_t len)
{
    if (handle != s_start_hdl + AURIQUE_IDX_CP_VAL) return;

    aurique_frame_t f;
    if (!aurique_frame_unpack(data, len, &f)) {
        APP_LOG_WARNING("aurique CP: bad CRC or length");
        return;
    }

    switch (f.opcode) {
    case AURIQUE_OP_SYNC_TIME:
        if (f.payload_len == 4) {
            uint32_t ts = (uint32_t)f.payload[0]
                        | ((uint32_t)f.payload[1] << 8)
                        | ((uint32_t)f.payload[2] << 16)
                        | ((uint32_t)f.payload[3] << 24);
            app_time_set_unix_utc(ts);
        }
        break;
    case AURIQUE_OP_START_MEASURE: /* TODO: start ad-hoc sampling */ break;
    case AURIQUE_OP_STOP_MEASURE:  /* TODO: stop ad-hoc sampling  */ break;
    case AURIQUE_OP_SET_CONFIG:    /* TODO: parse TLVs            */ break;
    case AURIQUE_OP_GET_CONFIG:    /* TODO: respond on Config char*/ break;
    case AURIQUE_OP_PULL_HISTORY:  /* TODO: kick off history drain */ break;
    case AURIQUE_OP_FACTORY_RESET:
        if (f.payload_len == 4) {
            uint32_t magic = (uint32_t)f.payload[0] | ((uint32_t)f.payload[1] << 8)
                           | ((uint32_t)f.payload[2] << 16) | ((uint32_t)f.payload[3] << 24);
            if (magic == AURIQUE_FACTORY_RESET_MAGIC) {
                /* TODO: clear littlefs + reboot */
            }
        }
        break;
    case AURIQUE_OP_ENTER_DFU:     /* TODO: reboot into OTAS bootloader */ break;
    default:
        APP_LOG_WARNING("aurique CP: unknown opcode 0x%02X", f.opcode);
        break;
    }
}

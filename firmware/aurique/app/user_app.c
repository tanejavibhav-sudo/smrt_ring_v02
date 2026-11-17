/**
 *****************************************************************************************
 * @file  user_app.c
 * @brief Aurique application layer — GAP role, advertising, BLE event dispatch.
 *
 * Based on `ble_app_template/Src/user/user_app.c` from Goodix SDK v2.1.1.
 * Modifications:
 *   – Advertising name prefixed `AUR-` with the ring's short serial
 *   – Aurique Health Service UUID placed in the AdvData complete-UUIDs-128
 *   – Boot-time schedule of sensor sampling timers
 *   – BLE event dispatch wired into aurique_service.c
 *****************************************************************************************
 */

#include "user_app.h"
#include "aurique_service.h"
#include "aurique_opcodes.h"
#include "sensors.h"
#include "dis.h"
#include "bas.h"
#include "app_timer.h"
#include "app_log.h"
#include "app_error.h"

/* ----- GAP configuration (values copied from Goodix recommendations) ------ */
#define DEVICE_NAME_PREFIX           "AUR-"
#define APP_ADV_FAST_MIN_INTERVAL    32    /* 20 ms   */
#define APP_ADV_FAST_MAX_INTERVAL    48    /* 30 ms   */
#define APP_ADV_SLOW_MIN_INTERVAL    1600  /* 1   s   */
#define APP_ADV_SLOW_MAX_INTERVAL    4000  /* 2.5 s   */
#define APP_ADV_TIMEOUT_IN_SECONDS   0     /* infinite */

/* Aurique Health Service UUID (128-bit, little-endian in AdvData) */
static const uint8_t s_aurique_adv_uuid[16] = {
    0x11, 0x2A, 0x0C, 0xB7, 0xD6, 0xE4, 0x88, 0x9A,
    0x6C, 0x4F, 0x7E, 0x5B, 0x00, 0x00, 0x91, 0xA0,
};

/* Sensor sampling cadence — overwritten by OP_SET_CONFIG */
static uint16_t s_hr_interval_s   = 300;
static uint16_t s_spo2_interval_s = 900;
static uint16_t s_temp_interval_s = 300;

/* Forward decl */
static void aurique_on_connected(uint8_t conn_idx);
static void aurique_on_disconnected(uint8_t conn_idx, uint8_t reason);
static void on_sample_due(void *arg);

/*
 * ---------------------------------------------------------------------------
 * BLE event handler — called by the Goodix stack from main().
 * We only switch on the events we need; everything else is forwarded to the
 * default Goodix behaviour (profile dispatchers, security manager, etc.).
 * ---------------------------------------------------------------------------
 */
void ble_evt_handler(const ble_evt_t *p_evt)
{
    switch (p_evt->evt_id) {
    case BLE_COMMON_EVT_STACK_INIT:
        services_init();
        gap_params_init();
        adv_params_init();
        app_adv_start();
        break;

    case BLE_GAPC_EVT_CONNECTED:
        aurique_on_connected(p_evt->evt.gapc_evt.index);
        break;

    case BLE_GAPC_EVT_DISCONNECTED:
        aurique_on_disconnected(p_evt->evt.gapc_evt.index,
                                p_evt->evt.gapc_evt.params.disconnected.reason);
        break;

    case BLE_GAPM_EVT_ADV_STOP:
        /* Fall back to slow advertising to conserve battery. */
        app_adv_start_slow();
        break;

    default:
        /* Let the SDK handle everything else (OTAS, SM, pairing …) */
        break;
    }
}

/*
 * ---------------------------------------------------------------------------
 * Service / profile initialisation. Order matters — DIS first, then BAS,
 * finally the Aurique custom service. OTAS lives in `components/profiles/otas`
 * and is initialised by the SDK when `custom_config.h` sets `OTAS_INIT = 1`.
 * ---------------------------------------------------------------------------
 */
void services_init(void)
{
    dis_init_t dis_init = {
        .char_mask       = DIS_CHAR_FULL,
        .manufact_name_str = { .p_str = "Aurique",   .length = 7 },
        .model_num_str     = { .p_str = "RingPro",   .length = 7 },
        .fw_rev_str        = { .p_str = "0.1.0-dev", .length = 9 },
        .hw_rev_str        = { .p_str = "A",         .length = 1 },
    };
    APP_ERROR_CHECK(dis_service_init(&dis_init));

    bas_init_t bas_init = { .char_mask = BAS_CHAR_FULL, .batt_lvl = 100 };
    APP_ERROR_CHECK(bas_service_init(&bas_init, 1));

    APP_ERROR_CHECK(aurique_service_init());
}

/*
 * ---------------------------------------------------------------------------
 * GAP parameters — device name, appearance, preferred connection params.
 * ---------------------------------------------------------------------------
 */
void gap_params_init(void)
{
    char full_name[16];
    const uint8_t serial[4] = { 0 }; /* TODO(hw-id): read from flash UICR */
    snprintf(full_name, sizeof(full_name), "%s%02X%02X%02X%02X",
             DEVICE_NAME_PREFIX, serial[0], serial[1], serial[2], serial[3]);

    APP_ERROR_CHECK(ble_gap_device_name_set(BLE_GAP_WRITE_PERM_DISABLE,
                                            (const uint8_t *)full_name,
                                            strlen(full_name)));
    APP_ERROR_CHECK(ble_gap_appearance_set(0x0343 /* Health ring */));

    ble_gap_conn_param_t pref = {
        .interval_min = 24,      /* 30 ms */
        .interval_max = 40,      /* 50 ms */
        .slave_latency = 0,
        .sup_timeout = 400,      /* 4 s   */
    };
    APP_ERROR_CHECK(ble_gap_ppcp_set(&pref));
}

/*
 * ---------------------------------------------------------------------------
 * Advertising payload — includes the Aurique service UUID so iOS/Android
 * can discover us without name scanning.
 * ---------------------------------------------------------------------------
 */
void adv_params_init(void)
{
    ble_gap_adv_data_t adv_data;
    uint8_t idx = 0;
    uint8_t buf[31];

    /* Flags */
    buf[idx++] = 0x02;
    buf[idx++] = 0x01;
    buf[idx++] = 0x06;                       /* LE General Discoverable + BR/EDR not supported */

    /* Complete list of 128-bit service UUIDs */
    buf[idx++] = 0x11;                       /* length = 1 + 16 */
    buf[idx++] = 0x07;
    memcpy(&buf[idx], s_aurique_adv_uuid, 16);
    idx += 16;

    adv_data.data = buf;
    adv_data.length = idx;
    APP_ERROR_CHECK(ble_gap_adv_data_set(0, BLE_GAP_ADV_DATA_TYPE_DATA, buf, idx));

    ble_gap_adv_param_t adv_param = {
        .adv_mode          = BLE_GAP_ADV_TYPE_ADV_IND,
        .disc_mode         = BLE_GAP_DISC_MODE_GEN_DISCOVERABLE,
        .adv_intv_min      = APP_ADV_FAST_MIN_INTERVAL,
        .adv_intv_max      = APP_ADV_FAST_MAX_INTERVAL,
        .chnl_map          = BLE_GAP_ADV_CHANNEL_37_38_39,
        .max_tx_pwr        = 0,              /* 0 dBm */
    };
    APP_ERROR_CHECK(ble_gap_adv_param_set(0, BLE_GAP_OWN_ADDR_STATIC, &adv_param));
}

void app_adv_start(void)       { APP_ERROR_CHECK(ble_gap_adv_start(0, APP_ADV_TIMEOUT_IN_SECONDS)); }
void app_adv_start_slow(void)  { /* TODO: re-set slow intervals then restart */ }

/*
 * ---------------------------------------------------------------------------
 * Connection lifecycle hooks
 * ---------------------------------------------------------------------------
 */
static void aurique_on_connected(uint8_t conn_idx)
{
    APP_LOG_INFO("Aurique: central connected (idx=%u)", conn_idx);
    aurique_service_on_connect(conn_idx);

    /* Schedule the first sensor sample for 1 s from now. */
    static app_timer_id_t s_sample_tmr = { 0 };
    if (s_sample_tmr.timer_id == NULL) {
        app_timer_create(&s_sample_tmr, ATIMER_REPEATED, on_sample_due);
    }
    app_timer_start(s_sample_tmr, s_hr_interval_s * 1000, NULL);
}

static void aurique_on_disconnected(uint8_t conn_idx, uint8_t reason)
{
    APP_LOG_INFO("Aurique: disconnected (idx=%u reason=0x%02X)", conn_idx, reason);
    aurique_service_on_disconnect(conn_idx);
    app_adv_start();   /* resume advertising */
}

/*
 * ---------------------------------------------------------------------------
 * Periodic sensor sample — reads each sensor, packs an AuriqueSample frame,
 * and asks the service to notify it.
 * ---------------------------------------------------------------------------
 */
static void on_sample_due(void *arg)
{
    (void)arg;
    aurique_sample_t sample = { 0 };
    sample.ts = app_time_get_unix_utc();
    sample.heart_rate     = ppg_read_heart_rate();      /* stub */
    sample.spo2           = ppg_read_spo2();            /* stub */
    sample.hrv_rmssd      = ppg_read_hrv_rmssd();       /* stub */
    sample.skin_temp_c_x100 = skin_temp_read_c_x100();  /* stub */
    sample.rr_interval_ms = ppg_read_last_rr_ms();      /* stub */
    sample.activity       = imu_activity_class();       /* stub */
    sample.quality        = ppg_signal_quality();       /* stub */

    aurique_service_notify_sample(&sample);
}

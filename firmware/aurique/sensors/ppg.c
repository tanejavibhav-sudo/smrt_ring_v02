/*
 * Driver target: TODO(hw-id) — PPG / optical AFE on the Aurique ring.
 *
 * Candidates (pick one once PCB is identified):
 *   • Goodix GH3011 / GH3220 / GH3252   (same vendor as the MCU – likely choice)
 *   • Maxim MAX30101 / MAX30102
 *   • Osram SFH 7072
 *
 * Until the real part is known, every function in this file returns
 * `AURIQUE_ERR_SENSOR_FAILURE`-style sentinels so no fake data can slip
 * through to the Aurique BLE live stream.
 *
 * DO NOT invent register addresses. The whole point of this stub file is to
 * preserve build-ability for CI while making it IMPOSSIBLE to ship real
 * firmware without a real driver underneath.
 */
#include <stdint.h>
#include "sensors.h"
#include "app_log.h"

static bool s_init_done = false;

void ppg_init(void)
{
    s_init_done = false;
    APP_LOG_WARNING("ppg_init: stub — TODO(hw-id). PPG not initialised.");
}

uint8_t ppg_read_heart_rate(void)      { (void)s_init_done; return 0; }   /* 0 = invalid in protocol */
uint8_t ppg_read_spo2(void)            { return 0; }
uint8_t ppg_read_hrv_rmssd(void)       { return 0; }
uint16_t ppg_read_last_rr_ms(void)     { return 0; }
uint8_t ppg_signal_quality(void)       { return 0; }

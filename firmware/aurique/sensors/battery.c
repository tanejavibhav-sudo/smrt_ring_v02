/*
 * Battery driver — safe stub. Reads SAR ADC against the LDO reference.
 * Works regardless of the PPG/IMU identification outcome, but the actual
 * voltage-to-percent LUT must be tuned against the specific LiPo cell
 * in the ring (TODO(hw-id) — cell capacity + chemistry curve).
 */
#include <stdint.h>
#include "sensors.h"
#include "app_log.h"

void battery_init(void) {}

/* Returns 0..100 OR 255 if unknown. Mobile protocol treats 255 as "unknown". */
uint8_t battery_read_percent(void)
{
    APP_LOG_INFO("battery_read_percent: stub returning unknown");
    return 255;
}

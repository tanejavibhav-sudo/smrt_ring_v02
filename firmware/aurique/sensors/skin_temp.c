/*
 * Driver target: TODO(hw-id) — skin-temperature path.
 *
 * Possibilities:
 *   • Dedicated IC: MAX30205, TMP117.
 *   • On-die MCU temperature (worst for accuracy but common in rings).
 *   • NTC thermistor + resistor divider into SAR_ADC.
 *
 * This stub returns INT16_MIN so the mobile client renders an em-dash.
 */
#include <stdint.h>
#include <limits.h>
#include "sensors.h"

void  skin_temp_init(void) {}
int16_t skin_temp_read_c_x100(void) { return INT16_MIN; }

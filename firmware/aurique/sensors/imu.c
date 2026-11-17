/*
 * Driver target: TODO(hw-id) — 6-axis IMU on the Aurique ring.
 *
 * Candidates:  LSM6DSOX, LSM6DSL, BMI270, STK8321 + L3GD20.
 *
 * This stub returns `activity = 0 (still)` and 0 steps. Real driver must:
 *   • Configure wake-on-motion on INT_IMU to pulse the PPG duty cycle.
 *   • Run the step-counting pipeline on the raw accel stream.
 *   • Classify activity (still / light / moderate / vigorous) via the
 *     windowed magnitude of filtered acceleration.
 */
#include <stdint.h>
#include "sensors.h"
#include "app_log.h"

void imu_init(void) { APP_LOG_WARNING("imu_init: stub — TODO(hw-id)"); }

uint8_t  imu_activity_class(void)   { return 0; }
uint16_t imu_steps_delta(void)      { return 0; }

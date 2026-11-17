#ifndef AURIQUE_SENSORS_H__
#define AURIQUE_SENSORS_H__

#include <stdint.h>

void    ppg_init(void);
uint8_t  ppg_read_heart_rate(void);
uint8_t  ppg_read_spo2(void);
uint8_t  ppg_read_hrv_rmssd(void);
uint16_t ppg_read_last_rr_ms(void);
uint8_t  ppg_signal_quality(void);

void    imu_init(void);
uint8_t  imu_activity_class(void);
uint16_t imu_steps_delta(void);

void    skin_temp_init(void);
int16_t skin_temp_read_c_x100(void);

void    battery_init(void);
uint8_t battery_read_percent(void);

#endif /* AURIQUE_SENSORS_H__ */

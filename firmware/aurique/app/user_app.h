/**
 *****************************************************************************************
 * @file  user_app.h
 *****************************************************************************************
 */
#ifndef AURIQUE_USER_APP_H__
#define AURIQUE_USER_APP_H__

#include <stdint.h>
#include <stddef.h>
#include "ble_evt.h"   /* from Goodix SDK */

void ble_evt_handler(const ble_evt_t *p_evt);
void services_init(void);
void gap_params_init(void);
void adv_params_init(void);
void app_adv_start(void);
void app_adv_start_slow(void);

#endif /* AURIQUE_USER_APP_H__ */

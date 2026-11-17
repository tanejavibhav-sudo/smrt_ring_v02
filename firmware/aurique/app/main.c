/**
 *****************************************************************************************
 * @file  main.c
 * @brief Aurique ring firmware entry point.
 *
 * Mirrors the Goodix ble_app_template skeleton (SDK v2.1.1,
 *   projects/ble/ble_peripheral/ble_app_template/Src/user/main.c).
 * We DO NOT fork the Goodix BLE stack — we add Aurique on top.
 *****************************************************************************************
 */

#include "user_app.h"
#include "user_periph_setup.h"
#include "gr_includes.h"
#include "scatter_common.h"
#include "flash_scatter_config.h"
#include "custom_config.h"
#include "patch.h"
#include "app_log.h"

/* Reserve stack heap for the Bluetooth protocol stack (same macro as
   Goodix templates — size comes from custom_config.h). */
STACK_HEAP_INIT(heaps_table);

int main(void)
{
    /* 1. Bring up board-level peripherals (I2C, SPI, GPIO, ADC, UART log). */
    app_periph_init();

    APP_LOG_INFO("Aurique ring firmware boot; build %s %s", __DATE__, __TIME__);

    /* 2. Initialise the Goodix BLE 5.1 stack.
       `ble_evt_handler` is defined in user_app.c and dispatches GAP/GATT
       events to the Aurique service + profile stack. */
    ble_stack_init(ble_evt_handler, &heaps_table);

    /* 3. Main loop: the stack is event-driven and sleeps via pwr_mgmt_schedule.
       Sensor sampling is scheduled from app_timer callbacks registered in
       user_app.c; nothing runs in a busy loop. */
    for (;;) {
        app_log_flush();
        pwr_mgmt_schedule();
    }
}

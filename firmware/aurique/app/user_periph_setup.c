/**
 *****************************************************************************************
 * @file  user_periph_setup.c
 * @brief Peripheral initialisation stub.
 *
 * Pin assignments and bus choices depend on the ring PCB — identify the
 * physical components first (see firmware/aurique/README.md step 8.4), then
 * resolve every TODO(hw-id) macro.
 *****************************************************************************************
 */
#include "user_periph_setup.h"
#include "app_log.h"
#include "app_error.h"
#include "gr55xx_hal.h"

/* ----- Pin-mux map: TODO(hw-id) — resolve from PCB inspection ---------- */
#define PIN_I2C_SDA      APP_IO_PIN_UNDEFINED
#define PIN_I2C_SCL      APP_IO_PIN_UNDEFINED
#define PIN_SPI_SCK      APP_IO_PIN_UNDEFINED
#define PIN_SPI_MOSI     APP_IO_PIN_UNDEFINED
#define PIN_SPI_MISO     APP_IO_PIN_UNDEFINED
#define PIN_SPI_CS_IMU   APP_IO_PIN_UNDEFINED
#define PIN_INT_IMU      APP_IO_PIN_UNDEFINED
#define PIN_INT_PPG      APP_IO_PIN_UNDEFINED
#define PIN_CHG_STAT     APP_IO_PIN_UNDEFINED
#define PIN_UART_LOG_TX  APP_IO_PIN_UNDEFINED

/* UART log — only if a debug test point is exposed on the ring.
   On release hardware this is almost always disabled. */
static void log_uart_init(void)
{
#if defined(AURIQUE_LOG_UART)
    /* TODO(hw-id): verify tx pin + baud. */
    app_log_init(NULL);
#endif
}

void app_periph_init(void)
{
    /* Clock, power-mgmt, patch — the SDK init macros do the heavy lifting. */
    system_clock_init();
    pwr_mgmt_mode_set(PMR_MGMT_SLEEP_MODE);   /* lowest power with RAM retention */

    log_uart_init();
    /* I2C / SPI init intentionally deferred to the first sensor driver that
       needs them (sensors/ppg.c, sensors/imu.c) so the bus power can be
       gated per-measurement. */

    APP_LOG_INFO("app_periph_init done (stub — TODO(hw-id) macros unresolved)");
}

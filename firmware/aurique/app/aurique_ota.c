/**
 * aurique_ota.c — stub that defers to Goodix OTAS.
 *
 * The Goodix SDK already ships a complete OTAS profile at
 * `components/profiles/otas/` and a bootloader at
 * `projects/ble/dfu/app_bootloader`. We DO NOT replace them — we only add
 * Aurique-side checks (signed-image verification, downgrade protection).
 */
#include <stdint.h>
#include "app_log.h"

void aurique_ota_init(void)
{
    APP_LOG_INFO("aurique_ota_init: delegating to Goodix OTAS");
    /* TODO(ota): register signed-image verifier against public key in
       app_cfg_region. Reject unsigned / wrong-key / downgrade images. */
}

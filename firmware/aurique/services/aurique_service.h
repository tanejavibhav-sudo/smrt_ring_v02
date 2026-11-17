#ifndef AURIQUE_SERVICE_H__
#define AURIQUE_SERVICE_H__

#include <stdint.h>
#include "aurique_opcodes.h"

uint32_t aurique_service_init(void);
void     aurique_service_on_connect(uint8_t conn_idx);
void     aurique_service_on_disconnect(uint8_t conn_idx);
void     aurique_service_on_write(uint16_t handle, const uint8_t *data, uint16_t len);

uint32_t aurique_service_notify_sample(const aurique_sample_t *sample);
uint32_t aurique_service_notify_status(const aurique_status_t *status);

#endif /* AURIQUE_SERVICE_H__ */

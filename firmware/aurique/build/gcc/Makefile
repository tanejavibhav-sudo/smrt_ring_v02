# Aurique firmware — GCC Makefile fragment
#
# This Makefile is a scaffold. It assumes:
#   • $GR551X_SDK_ROOT points at an unpacked Goodix SDK v2.1.1
#   • arm-none-eabi-gcc is on PATH
#
# It intentionally does NOT compile yet — sensor drivers are stubs and
# user_periph_setup.c has unresolved TODO(hw-id) macros.

TARGET         := aurique
SDK_ROOT       ?= $(GR551X_SDK_ROOT)
ifndef SDK_ROOT
$(error Set GR551X_SDK_ROOT to the extracted Goodix SDK v2.1.1 path)
endif

BUILD_DIR      := build
APP_ROOT       := ../../app
SVC_ROOT       := ../../services
SENSORS_ROOT   := ../../sensors
PROTO_ROOT     := ../../protocol

# --- Source files -----------------------------------------------------------
C_SOURCES :=  \
  $(APP_ROOT)/main.c \
  $(APP_ROOT)/user_app.c \
  $(APP_ROOT)/user_periph_setup.c \
  $(APP_ROOT)/aurique_ota.c \
  $(SVC_ROOT)/aurique_service.c \
  $(PROTO_ROOT)/aurique_frame.c \
  $(SENSORS_ROOT)/ppg.c \
  $(SENSORS_ROOT)/imu.c \
  $(SENSORS_ROOT)/skin_temp.c \
  $(SENSORS_ROOT)/battery.c

# --- Goodix SDK sources (library mode, exact list copied from
# $(SDK_ROOT)/projects/ble/ble_peripheral/ble_app_template/GCC/Makefile) -----
include $(SDK_ROOT)/build/gcc/common.mk

# --- Include paths ---------------------------------------------------------
INCLUDES += \
  -I$(APP_ROOT) -I$(SVC_ROOT) -I$(SENSORS_ROOT) -I$(PROTO_ROOT) \
  -I$(SDK_ROOT)/components/sdk \
  -I$(SDK_ROOT)/components/profiles/bas \
  -I$(SDK_ROOT)/components/profiles/dis \
  -I$(SDK_ROOT)/components/profiles/otas \
  -I$(SDK_ROOT)/components/libraries/app_log \
  -I$(SDK_ROOT)/components/libraries/app_timer \
  -I$(SDK_ROOT)/drivers/inc \
  -I$(SDK_ROOT)/platform/include

# --- Final link ------------------------------------------------------------
LDSCRIPT       := $(SDK_ROOT)/build/gcc/gcc_linker_gr5515.lds
LDFLAGS        += -T$(LDSCRIPT)

all: $(BUILD_DIR)/$(TARGET).bin

$(BUILD_DIR)/$(TARGET).bin: $(C_SOURCES)
	@echo "TODO: resolve TODO(hw-id) in user_periph_setup.c + sensors/ before enabling compile"
	@echo "Then run: \$(CC) $(CFLAGS) $(INCLUDES) $(C_SOURCES) $(LDFLAGS) -o $@.elf"
	@echo "       \$(OBJCOPY) -O binary $@.elf $@"
	@false

clean:
	rm -rf $(BUILD_DIR)

.PHONY: all clean

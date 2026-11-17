# Aurique Ring Firmware (GR551x)

**Target**: Goodix GR551x (BLE 5.1, ARM Cortex-M4F)
**SDK**: `goodix-ble/GR551x.SDK` v2.1.1
**Scope**: Sensor acquisition + Aurique BLE protocol + OTA.

---

## Status

This is a **scaffold**, not a buildable firmware. It documents the project
structure, pins the SDK version, defines the Aurique application entry point,
and registers the Aurique BLE service. Sensor drivers contain clearly marked
`TODO(hw-id)` stubs because the actual PPG/IMU/temperature parts on the ring
PCB have not yet been identified from the FCC internal photos.

Nothing in this tree has been compiled or flashed. Progress gates:

1. User shares `Internal-Photos-6894227.pdf` (public FCC exhibit for
   2BDCP-CSSR9) **or** direct PCB photos.
2. Chip markings identified; datasheets attached under `datasheets/`.
3. Sensor drivers implemented against those datasheets.
4. First compile against real SDK path.
5. First flash via SWD on user's development ring.

**Do not claim "it works" until at least step 5 is signed off by the user.**

---

## Layout

```
firmware/aurique/
├─ README.md                  (this file)
├─ app/
│  ├─ main.c                  entry point – matches Goodix ble_app_template
│  ├─ user_app.c              GAP role, advertising, event dispatch
│  ├─ user_app.h
│  ├─ user_periph_setup.c     peripherals (I2C/SPI/GPIO/ADC) init
│  └─ aurique_ota.c           stub – defers to Goodix OTAS
├─ services/
│  ├─ aurique_service.c       custom GATT service A091…
│  ├─ aurique_service.h
│  ├─ aurique_opcodes.h       mirror of /app/firmware/docs protocol
│  └─ aurique_ring_buffer.c   history buffer, backed by littlefs
├─ sensors/
│  ├─ ppg.c                   TODO(hw-id) – PPG driver stub
│  ├─ imu.c                   TODO(hw-id) – IMU driver stub (step detection)
│  ├─ skin_temp.c             TODO(hw-id) – temp driver stub
│  └─ battery.c               on-chip SAR ADC + charging-IC GPIO (safe stubs)
├─ protocol/
│  ├─ aurique_frame.c         pack/unpack Aurique frames + CRC16-CCITT
│  └─ aurique_frame.h
├─ build/
│  ├─ gcc/                    Makefile fragment – references $GR551X_SDK_ROOT
│  └─ keil/                   placeholder uvprojx header
└─ datasheets/                NOT CHECKED IN – add after Phase 8.4
```

---

## Build (once hardware is identified)

### Prerequisites

- Goodix SDK v2.1.1 extracted locally, e.g. `/opt/GR551x_SDK_V2.1.1/`.
- ARM GCC toolchain `arm-none-eabi-gcc` 10.3 or later, OR Keil MDK 5.38+,
  OR IAR EWARM 9.30+.
- `JLink` + `Ozone` or `pyocd` for flashing.

### GCC

```bash
export GR551X_SDK_ROOT=/opt/GR551x_SDK_V2.1.1
cd firmware/aurique/build/gcc
make clean && make
# Output:  build/aurique.bin  (flash with J-Link / pyocd)
```

### Keil

Open `build/keil/aurique.uvprojx`, set `$GR551X_SDK_ROOT` via Project →
Options → C/C++ → Include Paths, then Build → F7.

---

## Sensor-driver policy

Each `sensors/*.c` MUST begin with a datasheet reference comment:

```c
/*
 * Driver target: <manufacturer> <part number>, rev <N>
 * Datasheet:     <file:/datasheets/NAME.pdf, page X>
 * I2C address:   0x??
 * Register map:  verified against datasheet section N.M on <date>
 */
```

If that comment is missing, the file is still a stub. Do **not** compile
into release firmware until it is present.

---

## OTA

We reuse Goodix `components/profiles/otas/` + `projects/ble/dfu/app_bootloader`
unchanged. `aurique_ota.c` only adds:

- Aurique-signed image header (Ed25519 signature over SHA-256 of image).
- A pre-flash check that refuses images whose minor-version drops without an
  explicit downgrade flag.

---

## Honesty disclaimer

This scaffold intentionally refuses to invent:

- Register addresses or sensor models (every stub reports `ERR_SENSOR_FAILURE`
  until replaced with a real driver).
- Any I2C/SPI bus wiring (pin maps live in `user_periph_setup.c` as
  `TODO(hw-id)` macros, not numbers).
- Working OTA signing keys (placeholder public key, never a private key).

This matches the project rule: *"Never claim functionality is tested without
actual verification."*

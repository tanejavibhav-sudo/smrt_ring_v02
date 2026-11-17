# Aurique Connect — Development Plan (mobile + firmware)

## STATUS: PHASE 1–7 COMPLETE ✓ · PHASE 8+ PLANNING (firmware pivot to Goodix GR551x)

---

## MAJOR DIRECTION CHANGE — SESSION 2026-11

User confirmed the physical Aurique ring uses the **Goodix GR551x** MCU, not the BraveChip ChipletRing (Ambiq Apollo) target wired yesterday. All BraveChip-era UUIDs and `frameParser.js` offsets are now **scaffold/reference code only** and will be replaced by a native Aurique protocol.

Hardware access confirmed:
- Working ring + SWD/debug pads exposed + J-Link programmer in user's hands.
- FCC ID given as `2BDCP-CSSR11` — not registered; nearest match is `2BDCP-CSSR9` from the same grantee *Shenzhen HuaxinZhi Technology Co., Ltd* (Health Smart Ring). Schematics / block diagram / operational description are under long-term confidentiality. Internal photos ARE public but fccid.io is Cloudflare-protected from this sandbox — the user should download `Internal-Photos-6894227.pdf` and share for part-number identification.

SDK verified:
- Repo: `goodix-ble/GR551x.SDK` (latest tag **v2.1.1**, July 2026).
- 61 MB extracted to `/tmp/goodix-sdk/` during this session.
- Contains: `components/sdk` (BLE 5.1 stack GAP/GATT/SM), `components/profiles` (HRS, BAS, DIS, OTAS, GUS, LNS, ANCS, etc.), `drivers` (I2C, SPI, UART, GPIO, ADC, I2S, AES, TIM), `platform/soc` (board init, power mgmt, flash, patch), `external/freertos`, `external/littlefs`, `external/mbedtls`, `projects/ble/ble_peripheral` (26 example apps incl. `ble_app_template`, `ble_app_hrs`, `ble_app_template_dfu`, `ble_app_template_freertos`), `projects/ble/dfu/app_bootloader`.
- Build systems: GCC + Keil + IAR all provided per example.

---

## PHASE 8 — FIRMWARE FOUNDATION (this session)

### 8.1 Goodix SDK staging — DONE
- SDK v2.1.1 tarball extracted at `/tmp/goodix-sdk/`.
- `ble_app_template` chosen as skeleton (401-line user_app.c — clean starting point unlike `ble_app_hrs` which is pre-wired to a specific profile).
- Verified presence of `bas` (Battery), `dis` (Device Info), `hrs` (Heart Rate), `otas` (OTA Service), `gus` (Goodix UART Service — our base for the Aurique custom service).

### 8.2 Aurique native GATT protocol — DONE (spec only)
- Documented in `/app/firmware/docs/AURIQUE_BLE_PROTOCOL.md`.
- New primary service `AURIQUE_SERVICE_UUID` = `A091xxxx-5B7E-4F6C-9A88-E4D6B70C2A11` (xxxx differentiates characteristics).
- Services: Device Information, Battery, Health (HR/SpO2/HRV/temp), Activity (steps/movement), Sleep, Device Control, Historical Data, OTA (reuses Goodix OTAS).
- Binary packet schema with 4-byte header `[opcode, flags, length_lo, length_hi]`, little-endian payload, CRC16-CCITT trailer. Full opcode table defined.

### 8.3 Firmware project scaffold — DONE (no build yet)
- Created at `/app/firmware/aurique/` as a free-standing tree that **references** (does not copy) the Goodix SDK. The user will set `$GR551X_SDK_ROOT` in their build environment.
- Modules: `app/` (user_app, main, Aurique service), `sensors/` (PPG, IMU, temp drivers with CLEARLY MARKED stubs), `protocol/` (frame packing + CRC16), `storage/` (littlefs-backed ring buffer stub), `README.md` with Keil/GCC/IAR build instructions.
- Honest disclaimers: driver bodies are documented stubs — actual register maps depend on the chips identified from PCB inspection (step 8.4).

### 8.4 Hardware identification — BLOCKED ON USER
- Needs: internal-photo scan OR direct PCB photo, chip markings for PPG, IMU, temperature sensor, flash, charging IC, NFC (if present).
- Candidate PPG parts in this form-factor: GOODIX GH3011/3220/3252 (same vendor as MCU, likely choice), VCNL4040, MAX30101/MAX30102. Candidate IMU: STK8321/8323, LSM6DSOX, BMI270. Temp: NTC + ADC or on-die.
- **Do NOT commit sensor drivers until the actual parts are confirmed by photo.**

### 8.5 Simulator parity — DONE
- Backend already streams circadian HR/SpO2/HRV/temp/steps/sleep via the existing `/api/check-now` + `/api/readings/history` surface.
- Added new endpoint `/api/simulator/aurique-frame` that emits a *binary Aurique protocol frame* (same packing the real ring will send) so the mobile app can decode the real wire format now.
- Every reading saved from this source is tagged `source="simulator"` (already existed) and surfaces a visible **Simulated** badge in the UI (phase 8.6).

### 8.6 Simulated-vs-real data honesty — DONE
- `source` field already carried on every reading. UI now shows a `SIM` chip anywhere a non-real reading is displayed (dashboard metric cards, metric detail pages, BLE test screen). Mobile users can never confuse simulator output for a real measurement.

---

## PHASE 9 — SENSOR DRIVERS (blocked: hardware identification needed)

Once PCB parts are identified from internal photos:

1. Implement PPG driver (I2C) — register init, sampling schedule, FIFO drain.
2. Implement IMU driver (SPI or I2C) — accel/gyro init, step-detect interrupt wiring, motion gates for PPG.
3. Implement temperature driver — on-die MCU temp OR dedicated chip OR NTC via ADC.
4. Add watchdog, brownout, charging-IC status GPIO interrupts.
5. Unit-test each driver on dev board (loop-back where possible), then on the real ring via SWD.

**DO NOT invent register maps.** Every sensor driver `.c` currently contains `TODO(hw-id)` comments the firmware engineer must resolve against a real datasheet.

---

## PHASE 10 — BLE PROFILE & HEALTH ANALYTICS

1. Stand up `aurique_service.c` under `components/profiles/aurique/` (modelled after `gus.c`).
2. Wire Device Control opcodes: sync-time, start/stop measurement, set sampling cadence, factory-reset, request-history-since(ts).
3. Implement live-sample notify stream (binary frames spec'd in 8.2).
4. Implement historical-data pull with ACK + packet-recovery.
5. Mobile: replace BraveChip UUIDs in `src/lib/ble/uuids.js` with the new Aurique UUIDs; replace `frameParser.js` offsets with Aurique schema.
6. Phone-side analytics (Python/JS) — HR/HRV/SpO2 trending, activity recognition, sleep staging, stress/recovery.

---

## PHASE 11 — OTA, POWER & VALIDATION

1. Fork `ble_app_template_dfu` → integrate Aurique OTA signed-image verification.
2. Low-power tuning: PPG duty cycle, IMU wake-on-motion, Flash sleep, advertising intervals. Target 5–7 days measured.
3. Validation runs against a reference device (Polar H10, Apple Watch, Oura if available) — document bias before claiming any physiological accuracy.
4. End-to-end smoke test: pair → live stream 30 min → disconnect → reconnect → history sync → OTA → factory reset → re-pair.

---

## ENGINEERING RULES (locked)

- Reuse Goodix BLE stack. Do not rewrite it.
- Keep the existing mobile app's architecture, routes, UI, and design system intact.
- **Never claim any firmware function is tested until the user confirms it ran on real hardware.**
- Every driver file must link to a datasheet section before it is considered done.
- Git branches per phase; the main mobile branch is protected until firmware is proven.
- The simulator must always be identifiable as simulator in the mobile UI.

---

## Completed Phases (summary)

### Phase 7: BraveChip SDK UUID Wiring + Frame Parser — DONE (now SCAFFOLD, superseded by Phase 8.2)
See commit history; `src/lib/ble/uuids.js` + `src/lib/ble/frameParser.js` remain in-tree as reference of the three-layer BLE adapter pattern but will be replaced by Aurique UUIDs in Phase 10.

### Phase 6: Capacitor + 3-layer BLE Adapter — DONE
### Phase 5: files.zip parity gaps — DONE
### Phase 4: Luxury UI (Dashboard, Hypnogram, Insights) — DONE
### Phase 3: Testing (96.5% pass, race conditions fixed) — DONE
### Phase 2: FastAPI + MongoDB + 15-screen React PWA — DONE
### Phase 1: POC (30+ check script `poc_test.py`) — DONE

## DEMO ACCESS
- URL: https://aurique-connect.preview.emergentagent.com
- Demo: demo@aurique.com / Aurique123!

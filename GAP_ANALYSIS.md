# Aurique — Gap Analysis & Additions Log (v1.1)

This document records what was identified as **missing** in the Aurique app when compared against:

1. **`BravechipSpace/ChipletRing-APPSDK`** — the vendor's native iOS/Android BLE SDK (proprietary protocol, physiological algorithms).
2. **`files.zip`** — the React Native companion-app scaffold containing intended modules (Auth, Sleep analytics, OTA, Platform Health, Privacy manifests).

…and what was **added** in this iteration to close those gaps.

---

## Vendor SDK Position

The BraveChip SDK is a **native iOS (Obj-C/Swift) + Android (Java)** library that wraps:
- Low-energy Bluetooth (standard BLE)
- BraveChip proprietary communication protocol
- BraveChip physiological algorithms (HR, HRV, sleep classification, etc.)

The SDK is **out of scope for the PWA** but defines the device-side contract that our `lib/deviceService.js` abstracts. When porting to React Native, the bodies of `deviceService` methods would call the vendor SDK directly. The abstraction surface is already designed for this swap.

---

## Gap Matrix

| # | Feature                                          | Before        | After (v1.1)                       |
|---|--------------------------------------------------|---------------|------------------------------------|
| 1 | HRV (RMSSD) in readings                          | ❌ missing    | ✅ in ReadingBundle, generator, dashboard, Sleep |
| 2 | 5-min sleep epochs (granular timeline)           | ❌ missing    | ✅ SleepEpoch array + visual timeline on Sleep |
| 3 | Aurique sleep score formula (35/30/20/15)         | ❌ different   | ✅ matches `SleepService.ts` spec exactly |
| 4 | Sleep insights cards (positive/warning/neutral)   | ❌ missing    | ✅ `/api/sleep/insights` + Sleep screen cards |
| 5 | Weekly / Monthly sleep reports (best/worst)       | ❌ missing    | ✅ `/api/sleep/report/{period}` + Sleep tabs |
| 6 | Refresh tokens (rotating)                        | ❌ missing    | ✅ `/api/auth/refresh` + silent axios refresh |
| 7 | Forgot / Reset password                           | ❌ missing    | ✅ `/api/auth/forgot-password`, `/auth/reset-password` + screen |
| 8 | User preferences (units, HR zones, avatar)        | ❌ partial    | ✅ metric/imperial toggle, rest/max HR fields |
| 9 | Respiratory rate                                  | ❌ missing    | ✅ on SleepSession + Daily view metric |
| 10 | Privacy: data export                              | ❌ missing    | ✅ `/api/privacy/export` + Profile button (JSON download) |
| 11 | Privacy: account delete (GDPR/DPDP)               | ❌ missing    | ✅ `/api/privacy/data` DELETE + Profile confirm flow |
| 12 | Firmware metadata (changelog, size, downloadUrl)  | ❌ partial    | ✅ `/api/device/firmware-info` + expandable changelog in Device |
| 13 | Sleep stage timeline visual                       | ❌ missing    | ✅ horizontal stage bar on Daily Sleep view |
| 14 | EncryptedStorage tokens                          | ⚠️ PWA uses localStorage | ✅ Adequate for PWA; RN port docs included |
| 15 | Platform Health (HealthKit / Health Connect)      | ⛔ native-only| 📁 `/app/native_port/PlatformHealthService.ts` reference |
| 16 | iOS PrivacyInfo.xcprivacy                        | ⛔ native-only| 📁 `/app/native_port/PrivacyInfo.xcprivacy` reference |
| 17 | Android health_permissions.xml                    | ⛔ native-only| 📁 `/app/native_port/health_permissions.xml` reference |
| 18 | Multi-device sync endpoint                        | ⏸ skipped     | One-device-per-user lock makes this unnecessary in scope; documented |
| 19 | Logout (server-side invalidate)                   | ❌ client-only| ✅ `/api/auth/logout` revokes refresh tokens |

---

## New Backend Endpoints (v1.1)

```
POST   /api/auth/refresh           { refresh_token } → new access + refresh
POST   /api/auth/logout            (optional refresh_token) → revoke
POST   /api/auth/forgot-password   { email } → demo_token (prod: emailed)
POST   /api/auth/reset-password    { token, new_password }
GET    /api/sleep/insights         → SleepInsight[]
GET    /api/sleep/report/weekly    → best/worst nights, avgs, insights
GET    /api/sleep/report/monthly   → best/worst nights, avgs, insights
GET    /api/device/firmware-info   → { changelog, size_bytes, download_url, ... }
POST   /api/privacy/export         → full user data JSON
DELETE /api/privacy/data           → permanent account + data deletion
```

## Modified Models

- **ReadingBundle** now includes `hrv_ms: int`.
- **SleepSession** now includes `avg_hrv_ms`, `respiratory_rate`, `interruptions`, `epochs: SleepEpoch[]`.
- **UserPublic / ProfileUpdate** now include `units`, `hr_zone_rest`, `hr_zone_max`, `avatar_url`.
- New: **SleepEpoch**, **SleepInsight**, **RefreshRequest**, **ForgotPasswordRequest**, **ResetPasswordRequest**.

## Frontend Additions (v1.1)

- `/auth/forgot-password` screen with two-step request + reset flow (demo token surfaced inline so the demo is testable without email).
- Silent refresh-token axios interceptor (`/lib/api.js`).
- Sleep screen redesigned with **Daily / Weekly / Monthly tabs**, **stage timeline**, **HRV / Resp rate / Interruptions cards**, **best-night/worst-night cards**, and **insight cards**.
- Dashboard now shows **HRV** card.
- Device screen shows **firmware download size** and an expandable **changelog**.
- Profile screen gained **units toggle**, **HR zones (rest/max)**, **Privacy & your data** section with **Export my data** (downloads JSON) and **Delete my account** (with confirmation).

## Native Port Reference (`/app/native_port/`)

Three files mirror what files.zip provided for the React Native port. They are **reference scaffolding only** (not used by the PWA) and should be copied verbatim into the RN project when porting:

- `PrivacyInfo.xcprivacy` — Apple privacy manifest (required Spring 2024+)
- `health_permissions.xml` — Android Health Connect permission declaration
- `PlatformHealthService.ts` — HealthKit + Health Connect writer (mirrors `files.zip` spec exactly)

## What's still vendor-side

- Real BLE pairing + characteristic read/write (replace `deviceService.js` method bodies in RN port with `react-native-ble-plx` + vendor SDK calls).
- Real DFU firmware transfer (replace `simulateDFUTransfer` in RN port's `OtaService.ts` with vendor SDK DFU API).
- Background BLE sync (use `react-native-background-fetch` in RN port).

---

## Test Coverage

`/app/backend/poc_test.py` now contains **50+ checks** covering every new endpoint:
- Refresh-token rotation
- Forgot → reset → new-password login
- HRV present in readings
- Sleep epochs count > 30, respiratory_rate, avg_hrv_ms
- Sleep insights cards
- Weekly + monthly sleep reports with best/worst
- Firmware-info metadata
- Privacy export with readings_count
- Profile preferences update (units → imperial)
- Privacy delete + post-delete auth invalidation

All checks pass.

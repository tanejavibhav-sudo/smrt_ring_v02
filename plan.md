# Aurique Connect — Development Plan (mobile-first PWA)

## STATUS: PHASE 1 + 2 + 3 COMPLETE ✓

### Phase 1: POC (combined) — DONE
- `/app/backend/poc_test.py` covers 30+ checks: auth, scan, pair-with-one-device-lock, check-now, history, insights daily/weekly/monthly, sleep, low-battery alert, disconnect→409 → reconnect, firmware update progress, settings (incl. invalid interval rejection), factory reset, demo login.
- All checks PASS.

### Phase 2: Full app build — DONE
Backend (FastAPI + Motor + JWT + circadian data generator + background scheduler) with all endpoints under /api.
Frontend (React PWA, 480px mobile shell, charcoal+rose-gold luxe aesthetic, bottom tab nav) with 15 screens covering all user stories.

### Phase 3: Testing — DONE
- testing_agent_v3: 96.5% pass rate (27/29 backend, 100% frontend).
- Root-cause bug found: cross-user collision because multiple users share same simulated device IDs (e.g. AUR-RINGPRO-1000); device-mutating ops were filtering by `id` only. Fixed all writes to filter by `{id, user_id}`.
- POC re-run after fix: all checks pass.

## DEMO ACCESS
- URL: https://aurique-connect.preview.emergentagent.com
- Demo: demo@aurique.com / Aurique123!

## KEY DESIGN DECISIONS
- Mobile-first PWA in 480px shell, bottom nav (Home/Insights/Device/Profile).
- Palette: charcoal #0E0E14, champagne→rose-gold gradients, ivory text, blush accents.
- Typography: Cormorant Garamond for displays, Inter for body.
- DeviceService abstraction (`/lib/deviceService.js`) mirrors the surface of a real BLE manager (react-native-ble-plx) — swap-in path for native port.

## CORE FEATURES DELIVERED
1. Secure pairing & reconnection (JWT auth, one-device-per-user)
2. Battery level with <10% alert auto-creation
3. Heart rate, SpO₂, skin temperature, stress, recovery (live + history)
4. Sleep tracking (deep/light/REM/awake + score + weekly chart)
5. Steps + calorie estimation (circadian-aware, ~6-10k/day)
6. Daily/weekly/monthly insights with delta percentages
7. Manual Check Now
8. Configurable measurement interval (5/15/30/60 min)
9. Firmware update with progress
10. Device settings (notification toggles)
11. Factory reset / unpair (with confirmation)
12. Alerts/notifications screen
13. Profile editing (name, height, weight, step/sleep goals)
14. Disconnected state UX (banner + reconnect CTA, check-now blocked)

## NEXT (post-MVP, optional)
- Web push for alerts
- Real BLE via Web Bluetooth API for desktop Chrome/Android
- Native port (Expo) using same backend + DeviceService surface
- More breathing/recovery exercises on Stress screen
first PWA)

## 1) Objectives
- Deliver a **premium mobile-first PWA** for Aurique ring/bracelet connectivity with a **luxury jewellery aesthetic** (charcoal + rose-gold gradients) using provided logo.
- Implement a **RN-portable DeviceService abstraction** that simulates BLE pairing/reconnect, battery, firmware update, and streaming health readings.
- Persist readings to **MongoDB**, generate **daily/weekly/monthly insights**, enforce **one paired device per user**, and provide **clear error/alert states**.
- Ship an MVP that is demo-ready: smooth animations, clean dashboard, and reliable data flow end-to-end.

## 2) Implementation Steps

### Phase 1: Core Flow POC (Isolation)
> Core workflow = “Pair one device → generate readings on interval / manual Check Now → persist → fetch latest/insights → low-battery alert + disconnect handling”.

**Backend POC (no frontend polish yet)**
1. Create minimal FastAPI app with:
   - `POST /api/poc/pair` (pair a simulated device to a userId; enforce one-device lock)
   - `POST /api/poc/unpair`
   - `POST /api/poc/check-now` (generate one reading bundle)
   - `GET /api/poc/latest` (latest bundle)
   - `GET /api/poc/insights?range=day|week|month` (basic aggregates)
2. Implement `data_generator.py` producing **circadian-aware** synthetic metrics (HR/SpO2/temp/steps/calories/stress + sleep summary) + battery drain.
3. Add a lightweight scheduler (APScheduler) to simulate interval reads per paired user.
4. Add alerts logic in POC:
   - battery <10% → low-battery alert
   - “device disconnected” simulated state → failed reading + error payload
5. Write a **single python test script** (`poc_test.py`) to validate end-to-end:
   - pair → scheduled tick → check-now → latest → insights → low-battery alert creation.
6. Fix until stable: correct schemas, aggregation correctness, idempotent pairing/unpairing.

**Phase 1 User Stories (POC)**
1. As a user, I can pair exactly one simulated Aurique device and get a clear success response.
2. As a user, I am prevented from pairing a second device and receive a helpful error.
3. As a user, I can press “Check Now” and get a fresh reading bundle persisted.
4. As a user, I can fetch latest readings and see consistent metric structure.
5. As a user, I receive a low-battery alert when simulated battery drops below 10%.

---

### Phase 2: V1 App Development (MVP end-to-end)
**Backend (promote POC → real API)**
1. Formalize collections: `users`, `devices`, `readings`, `sleep_sessions`, `alerts`, `aggregates`.
2. Implement API (no auth yet if it blocks testing; use a temporary `X-Demo-User` header):
   - Device: `/api/device/scan`, `/pair`, `/unpair`, `/reconnect`, `/me`, `/check-now`, `/settings`, `/firmware-update`, `/reset`
   - Readings: `/api/readings/latest`, `/api/readings/history`, `/api/readings/manual`
   - Insights: `/api/insights/daily|weekly|monthly`
   - Sleep: `/api/sleep/latest`, `/api/sleep/history`
   - Alerts: `/api/alerts`, `/api/alerts/{id}/read`
   - Profile: `/api/profile` (stub minimal)
3. Keep scheduler-based generation + manual generation; ensure all endpoints are deterministic and return clean error states.

**Frontend (mobile-first PWA)**
1. Build app shell:
   - 480px centered mobile frame, bottom tab nav (Home/Insights/Device/Profile), route transitions (framer-motion).
   - Branding: use `/public/brand/aurique-logo.jpg`, charcoal background, gold gradients, glass cards.
2. Core routes:
   - `/welcome`, `/onboarding`, `/pair`, `/` dashboard, `/device`, `/insights`, `/alerts`, `/profile`.
3. Core components: `GlassCard`, `MetricCard`, `RingProgress`, `GoldButton`, `AlertBanner`, `ScanningOrb`, `BottomNav`.
4. Implement `services/deviceService.js`:
   - Methods mirror RN BLE manager surface (scan/pair/reconnect/checkNow/subscribeToUpdates via polling).
5. Error/empty states:
   - No device paired → dashboard CTA to pair.
   - Disconnected → banner + reconnect action.
   - Failed read → retry + last-known values.

**Conclude Phase 2 with one round of end-to-end testing (testing_agent_v3)**

**Phase 2 User Stories (V1)**
1. As a user, I can complete onboarding and pair a device via a guided scanning flow.
2. As a user, I see a dashboard with the latest HR/SpO2/sleep/steps/temp/stress and device battery.
3. As a user, I can tap “Check Now” and see the dashboard refresh within seconds.
4. As a user, I can change measurement interval in Device settings and the refresh cadence updates.
5. As a user, I can open Alerts and view low-battery/disconnect notifications.

---

### Phase 3: Add More Features (Production-friendly modularization)
1. Add detailed metric screens + charts:
   - `/heart-rate`, `/spo2`, `/sleep`, `/activity`, `/stress`, `/temperature` using recharts.
2. Add richer insights:
   - trend cards, deltas vs prior period, sleep stage breakdown visuals.
3. Firmware update simulation:
   - progress UI + backend state machine; allow cancel/retry.
4. Local “encrypted” storage (pragmatic MVP):
   - store session/device id and last-known readings using a small client-side wrapper (document limitations).
5. Refactor into modules:
   - backend routers/services, frontend feature folders; keep DeviceService swap-in notes for React Native.

**Conclude Phase 3 with one round of end-to-end testing (testing_agent_v3)**

**Phase 3 User Stories (Expansion)**
1. As a user, I can open Heart Rate details and view a day/week/month chart.
2. As a user, I can view Sleep insights with stage breakdown and weekly averages.
3. As a user, I can view Activity with steps/calories goal progress and hourly bars.
4. As a user, I can run a firmware update and see accurate progress + completion state.
5. As a user, I can see weekly/monthly insight summaries with clear trends.

---

### Phase 4: Authentication + One-Device-Per-Account Enforcement (JWT)
1. Add auth:
   - `/api/auth/register`, `/api/auth/login`, `/api/auth/me` (JWT)
   - Seed demo user: `demo@aurique.com / Aurique123!`
2. Move “one device” lock to authenticated userId.
3. Update frontend auth flows:
   - `/auth/login`, `/auth/register`, route guards, logout.
4. Tighten security/validation:
   - password hashing (bcrypt), token expiry, input validation.

**Conclude Phase 4 with one round of end-to-end testing (testing_agent_v3)**

**Phase 4 User Stories (Auth)**
1. As a user, I can register and log in to my Aurique account.
2. As a user, my paired device is bound to my account and persists across sessions.
3. As a user, I cannot pair a second device while one is already paired to my account.
4. As a user, I can log out and my session is cleared.
5. As a user, I can log back in and instantly see my latest readings and insights.

## 3) Next Actions
1. Implement Phase 1 backend POC endpoints + data generator + scheduler.
2. Run `poc_test.py` until pairing/reading/insights/alerts are stable.
3. Promote POC endpoints to the full `/api/*` surface and build the Phase 2 mobile-first UI shell + pairing + dashboard.
4. Run testing_agent_v3 on Phase 2 and fix issues before expanding features.

## 4) Success Criteria
- Core flow is reliable: pair (single device) → scheduled/manual readings → persisted → latest/insights correct.
- Low-battery (<10%) and disconnect states produce clear alerts and UI recovery actions.
- V1 PWA feels premium: branded, smooth transitions, readable charts, and consistent components.
- End-to-end tests pass for Phase 2–4 user stories without regressions.
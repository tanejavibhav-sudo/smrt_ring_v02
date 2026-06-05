# Aurique — Mobile App Build Guide (Capacitor)

The Aurique PWA has been wrapped with **Capacitor 7**. Both **iOS** and **Android** native projects are checked in under `/app/frontend/ios/` and `/app/frontend/android/`.

The web codebase is the source of truth — every screen, route, and design lives in `/app/frontend/src`. Capacitor just bundles the web build into a native shell with real BLE + push + storage.

---

## 1. What was added

| File / Folder | Purpose |
|---|---|
| `capacitor.config.ts` | App ID `com.aurique.smartsense`, splash + status bar config |
| `src/lib/capacitor-init.js` | Initializes splash, status bar, BLE on app start |
| `src/lib/nativeBLE.js` | Native BLE wrapper around `@capacitor-community/bluetooth-le` |
| `resources/icon.svg`, `resources/splash.svg` | Brand sources for icon + splash generation |
| `ios/` | Generated Xcode project (Swift + Info.plist with BLE/Health permissions) |
| `android/` | Generated Android Studio project (Gradle + Manifest with BLE/Health permissions) |
| `ios/App/App/PrivacyInfo.xcprivacy` | Apple privacy manifest (mandatory since Spring 2024) |
| `android/app/src/main/res/xml/health_permissions.xml` | Health Connect declaration |

## 2. Useful scripts (added to `package.json`)

```bash
yarn mobile:build      # Build the web bundle for native
yarn mobile:sync       # Build + copy into ios/ and android/
yarn mobile:ios        # Build + sync + open Xcode
yarn mobile:android    # Build + sync + open Android Studio
yarn mobile:assets     # Regenerate icons & splash from resources/icon.svg + resources/splash.svg
```

## 3. Prerequisites (on your local machine)

### iOS
- macOS + **Xcode 15+**
- **CocoaPods** — `sudo gem install cocoapods`
- An Apple Developer account (free tier works for sideload testing; $99/yr for App Store)

### Android
- **Android Studio Hedgehog (2023.1.1)** or newer
- Android SDK 34 (Capacitor 7 minimum)
- JDK 17

## 4. Local build steps

### iOS

```bash
git clone <your-repo>
cd <repo>/frontend
yarn install
cd ios/App && pod install && cd ../..
yarn mobile:ios            # opens Xcode at the workspace
```

In Xcode:
1. Select the **App** target → **Signing & Capabilities** → set your Apple Team.
2. Add capabilities: **HealthKit**, **Background Modes** (Bluetooth central + background fetch).
3. Plug in your iPhone → press **▶ Run**.

### Android

```bash
cd frontend
yarn install
yarn mobile:android        # opens Android Studio at the project
```

In Android Studio:
1. Wait for Gradle sync (first time: ~3 min).
2. Plug in an Android phone (Developer Mode + USB debugging on) or start an emulator.
3. Click **▶ Run**.

## 5. Backend URL

The mobile build reads `REACT_APP_BACKEND_URL` at build time. Make sure `/app/frontend/.env` points at your **publicly reachable** API host (the current `https://aurique-connect.preview.emergentagent.com` works during development). For production set it to your deployed backend domain before running `yarn mobile:sync`.

> ⚠️ The mobile app **cannot** reach `localhost:8001`. It must hit a public URL.

## 6. Real BLE integration

`src/lib/nativeBLE.js` currently uses the **standard Bluetooth SIG Heart Rate service** as a placeholder so any generic BLE ring is reachable. To talk to the actual **BraveChip Aurique ring**:

1. Open the [BraveChip ChipletRing-APPSDK](https://github.com/BravechipSpace/ChipletRing-APPSDK) docs.
2. Update these constants at the top of `nativeBLE.js`:
   ```js
   const AURIQUE_SERVICE   = '<UUID from SDK>';
   const AURIQUE_TX_CHAR   = '<TX UUID from SDK>';
   const AURIQUE_RX_CHAR   = '<RX UUID from SDK>';
   ```
3. Implement `parseFrame(bytes)` per the BraveChip frame layout (`opcode | payload | checksum`).
4. Wire `deviceService.scan/pair/checkNow` to **prefer** native BLE when `Capacitor.isNativePlatform()` is true and fall back to the backend simulation on web.

If the BraveChip protocol is too complex for JS (e.g. it needs proprietary signing), wrap the vendor native SDK into a **custom Capacitor plugin** (~80 lines of Swift + Kotlin glue).

## 7. App Store / Play Store submission checklist

### iOS
- [ ] App Store Connect: create app, bundle ID `com.aurique.smartsense`
- [ ] Set `MARKETING_VERSION = 1.0.0`, `CURRENT_PROJECT_VERSION = 1`
- [ ] Upload screenshots (use the in-app screens at 6.7" / 6.5" sizes)
- [ ] Privacy Manifest is already present at `ios/App/App/PrivacyInfo.xcprivacy`
- [ ] Health usage strings, Bluetooth strings already in Info.plist
- [ ] Submit via Xcode → Product → Archive → Distribute

### Android
- [ ] Play Console: create app, package `com.aurique.smartsense`
- [ ] Generate signed AAB: Build → Generate Signed Bundle/APK → AAB
- [ ] Provide privacy policy URL (data export + delete are already implemented under `/profile`)
- [ ] Health Connect declaration submitted (uses `health_permissions.xml`)

## 8. Over-the-air JS updates (optional but recommended)

Capacitor supports OTA updates for the JS bundle (no app store re-review for small fixes) via [`@capgo/capacitor-updater`](https://capgo.app/). Recommend integrating before first release.

## 9. What stays the same

- The **FastAPI + MongoDB backend** at `/app/backend/` — unchanged. The mobile app hits the same `/api/*` surface.
- Auth, JWT, refresh tokens — work identically.
- The entire React app — every screen, every animation, every feature works in the native shell.

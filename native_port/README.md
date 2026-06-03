# Aurique — Native Port Reference Files

This folder contains **reference scaffolding** for the future React Native (iOS + Android) port of Aurique. These files are NOT used by the PWA build — they are guides for copy-paste into the RN project alongside the BraveChip vendor SDK.

## Contents

| File | Purpose | Destination in RN project |
|---|---|---|
| `PrivacyInfo.xcprivacy` | Apple iOS privacy manifest (mandatory since Spring 2024) | `ios/Aurique/PrivacyInfo.xcprivacy` |
| `health_permissions.xml` | Android Health Connect permission declaration | `android/app/src/main/res/xml/health_permissions.xml` |
| `PlatformHealthService.ts` | Apple HealthKit + Google Health Connect writer | `src/services/PlatformHealthService.ts` |

## Port Plan Summary

1. Scaffold new RN project (`npx react-native init Aurique --template react-native-template-typescript`).
2. Install dependencies (mirrors `files.zip/package.json`):
   ```
   yarn add react-native-ble-plx react-native-encrypted-storage react-native-fs \
            react-native-health react-native-google-fit react-native-background-fetch \
            @react-navigation/native @react-navigation/bottom-tabs zustand axios
   ```
3. Drop the files in this folder into their RN destinations.
4. Rewrite `lib/deviceService.js` method bodies to call `react-native-ble-plx` + vendor BraveChip SDK (`ChipletRing-APPSDK`) instead of the simulated HTTP endpoints. The PWA backend remains the cloud sync target.
5. Port the existing React screens (`/app/frontend/src/pages/*`) to RN screens — the JSX maps cleanly to React Native components with simple swaps (`div` → `View`, `button` → `Pressable`, `recharts` → `react-native-svg-charts`, etc.).
6. Add iOS Info.plist usage strings: `NSHealthShareUsageDescription`, `NSHealthUpdateUsageDescription`, `NSBluetoothAlwaysUsageDescription`.
7. Hook OTA download to the vendor SDK's DFU API (replace `simulateDFUTransfer` in `OtaService.ts`).

The **backend (`/app/backend/`) stays as-is** — RN clients hit the same `/api/*` surface the PWA does.

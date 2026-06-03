// Aurique React Native Port — PlatformHealthService.ts (REFERENCE)
// ─────────────────────────────────────────────────────────────────
// This file is REFERENCE ONLY for the future React Native port.
// It is NOT used by the PWA build. It mirrors the spec from files.zip
// (HealthKit + Health Connect writes).
//
// To activate in the RN project:
//   1. Copy this file to `src/services/PlatformHealthService.ts`
//   2. Install: `yarn add react-native-health react-native-google-fit`
//   3. iOS: pod install + add HealthKit capability + Info.plist usage strings
//   4. Android: add health-connect dependency + reference health_permissions.xml
// ─────────────────────────────────────────────────────────────────

import { Platform } from 'react-native';
import AppleHealthKit, { HealthInputOptions, HealthKitPermissions } from 'react-native-health';
import GoogleFit, { Scopes } from 'react-native-google-fit';

const HK_PERMISSIONS: HealthKitPermissions = {
  permissions: {
    read: [
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.OxygenSaturation,
      AppleHealthKit.Constants.Permissions.BodyTemperature,
      AppleHealthKit.Constants.Permissions.Steps,
      AppleHealthKit.Constants.Permissions.SleepAnalysis,
      AppleHealthKit.Constants.Permissions.HeartRateVariability,
    ],
    write: [
      AppleHealthKit.Constants.Permissions.HeartRate,
      AppleHealthKit.Constants.Permissions.OxygenSaturation,
      AppleHealthKit.Constants.Permissions.BodyTemperature,
      AppleHealthKit.Constants.Permissions.Steps,
      AppleHealthKit.Constants.Permissions.SleepAnalysis,
      AppleHealthKit.Constants.Permissions.HeartRateVariability,
    ],
  },
};

const GF_OPTIONS = {
  scopes: [
    Scopes.FITNESS_ACTIVITY_READ, Scopes.FITNESS_ACTIVITY_WRITE,
    Scopes.FITNESS_HEART_RATE_READ, Scopes.FITNESS_HEART_RATE_WRITE,
    Scopes.FITNESS_BODY_READ, Scopes.FITNESS_BODY_WRITE,
    Scopes.FITNESS_SLEEP_READ, Scopes.FITNESS_SLEEP_WRITE,
  ],
};

class PlatformHealthService {
  private authorised = false;

  async requestPermissions(): Promise<boolean> {
    try {
      if (Platform.OS === 'ios') {
        await new Promise<void>((res, rej) =>
          AppleHealthKit.initHealthKit(HK_PERMISSIONS, (err) => err ? rej(new Error(err)) : res())
        );
        this.authorised = true;
        return true;
      }
      if (Platform.OS === 'android') {
        const result = await GoogleFit.authorize(GF_OPTIONS);
        this.authorised = result.success;
        return result.success;
      }
      return false;
    } catch {
      return false;
    }
  }

  async writeHeartRate(bpm: number, timestamp: Date): Promise<void> {
    if (!this.authorised) return;
    if (Platform.OS === 'ios') {
      const opts: HealthInputOptions = { value: bpm, startDate: timestamp.toISOString(), endDate: timestamp.toISOString() };
      await new Promise<void>((res, rej) => AppleHealthKit.saveHeartRateSample(opts, (err) => err ? rej(err) : res()));
    } else if (Platform.OS === 'android') {
      await GoogleFit.saveHeartRateSamples({ startDate: timestamp.toISOString(), endDate: timestamp.toISOString(), value: bpm });
    }
  }

  async writeSpO2(pct: number, timestamp: Date): Promise<void> {
    if (!this.authorised || Platform.OS !== 'ios') return;
    const opts: HealthInputOptions = { value: pct / 100, startDate: timestamp.toISOString(), endDate: timestamp.toISOString() };
    await new Promise<void>((res, rej) => AppleHealthKit.saveOxygenSaturationSample(opts, (err) => err ? rej(err) : res()));
  }

  async writeSteps(steps: number, startDate: Date, endDate: Date): Promise<void> {
    if (!this.authorised) return;
    if (Platform.OS === 'ios') {
      const opts: HealthInputOptions = { value: steps, startDate: startDate.toISOString(), endDate: endDate.toISOString() };
      await new Promise<void>((res, rej) => AppleHealthKit.saveSteps(opts, (err) => err ? rej(err) : res()));
    } else if (Platform.OS === 'android') {
      await GoogleFit.saveSteps({ startDate: startDate.toISOString(), endDate: endDate.toISOString(), steps });
    }
  }

  async writeSleepSession(session: { bedtime: number; wakeTime: number }): Promise<void> {
    if (!this.authorised) return;
    if (Platform.OS === 'ios') {
      const opts: HealthInputOptions = {
        startDate: new Date(session.bedtime).toISOString(),
        endDate: new Date(session.wakeTime).toISOString(),
        value: AppleHealthKit.Constants.SleepAnalysis.ASLEEP,
      };
      await new Promise<void>((res, rej) => AppleHealthKit.saveSleepSample(opts, (err) => err ? rej(err) : res()));
    } else if (Platform.OS === 'android') {
      await GoogleFit.saveSleep({
        startDate: new Date(session.bedtime).toISOString(),
        endDate: new Date(session.wakeTime).toISOString(),
        granularity: 1,
      });
    }
  }

  async bulkWriteDay(data: {
    heartRates?: { bpm: number; ts: Date }[];
    spo2Readings?: { pct: number; ts: Date }[];
    steps?: { count: number; start: Date; end: Date };
    sleepSession?: { bedtime: number; wakeTime: number };
  }): Promise<void> {
    if (!this.authorised) return;
    const tasks: Promise<void>[] = [];
    data.heartRates?.forEach(({ bpm, ts }) => tasks.push(this.writeHeartRate(bpm, ts)));
    data.spo2Readings?.forEach(({ pct, ts }) => tasks.push(this.writeSpO2(pct, ts)));
    if (data.steps) tasks.push(this.writeSteps(data.steps.count, data.steps.start, data.steps.end));
    if (data.sleepSession) tasks.push(this.writeSleepSession(data.sleepSession));
    await Promise.allSettled(tasks);
  }
}

export const platformHealthService = new PlatformHealthService();

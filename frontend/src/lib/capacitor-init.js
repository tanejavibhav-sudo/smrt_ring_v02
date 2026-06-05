/**
 * Capacitor bootstrap — runs once at app start.
 * Hides splash, sets status bar, initializes BLE plugin (all no-op on web).
 */
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { nativeBLE } from './nativeBLE';

export async function initCapacitor() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0A0A0F' });
  } catch { /* iOS may not support setBackgroundColor */ }
  try {
    await nativeBLE.initialize();
  } catch (e) {
    console.warn('BLE init failed:', e);
  }
  try {
    await SplashScreen.hide({ fadeOutDuration: 350 });
  } catch { /* noop */ }
}

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aurique.smartsense',
  appName: 'Aurique',
  webDir: 'build',
  ios: {
    contentInset: 'always',
    scheme: 'Aurique',
    backgroundColor: '#0A0A0F',
  },
  android: {
    backgroundColor: '#0A0A0F',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
    // Production: REACT_APP_BACKEND_URL is baked into the build.
    // For dev hot-reload point this at your machine's LAN IP.
    cleartext: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 2000,
      launchAutoHide: true,
      backgroundColor: '#0A0A0F',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0A0A0F',
      overlaysWebView: false,
    },
    BluetoothLe: {
      displayStrings: {
        scanning: 'Searching for your Aurique…',
        cancel: 'Cancel',
        availableDevices: 'Available Aurique devices',
        noDeviceFound: 'No nearby Aurique devices found',
      },
    },
  },
};

export default config;

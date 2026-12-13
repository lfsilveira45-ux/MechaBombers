import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.mechabombers.game',
  appName: 'MechaBombers',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    buildOptions: {
      // Release build options ready for APK export
    }
  }
};

export default config;

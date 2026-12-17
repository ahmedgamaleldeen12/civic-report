import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.shar3na.app',
  appName: 'شارعنا',
  webDir: 'dist/shar3na/browser',
  backgroundColor: '#141b24',
  plugins: {
    StatusBar: {
      style: 'DARK', // نص أبيض فوق شريط التطبيق الغامق
      backgroundColor: '#141b24',
    },
  },
};

export default config;

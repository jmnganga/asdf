import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'app.ninenineninestreak',
  appName: '999',
  webDir: 'out',
  backgroundColor: '#000000',
  android: {
    backgroundColor: '#000000',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_999',
      iconColor: '#FFFFFF',
      sound: 'chime.wav',
    },
  },
}

export default config

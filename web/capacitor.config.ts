// Capacitor configuration for wrapping the PWA into iOS (.ipa) and Android (.aab) store apps.
// Run: npm install @capacitor/core @capacitor/cli && npx cap add ios && npx cap add android
const config = {
  appId: 'app.ceyarkaikural.kids',
  appName: 'Thirukkural for kids of all ages',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#FFF8E7',
    },
  },
};

export default config;

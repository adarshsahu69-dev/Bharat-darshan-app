import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;

  return {
    ...base,
    icon: './assets/icon.png',
    android: {
      ...base.android,
      package: 'com.adarsh69.bharatdarshan',
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#FEF1DB',
      },
    },
    extra: {
      ...base.extra,
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
      supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
    },
    plugins: [
      'expo-image',
      'expo-secure-store',
      'expo-router',
      'expo-web-browser',
      '@sentry/react-native/expo',
    ],
  };
};
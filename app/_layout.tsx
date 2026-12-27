import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import { useFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as Sentry from '@sentry/react-native';

import { QueryClientProvider } from '@tanstack/react-query';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toast } from '@/components/Toast';
import { AuthProvider } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { statusBarStyle } from '@/theme/statusBar';
import { queryClient } from '@/lib/queryClient';

Sentry.init({
  dsn: 'https://dc145071d54f45bdac210fda22a28fc7@app.glitchtip.com/30514',
  tracesSampleRate: 0.01, // 1% of transactions
  enableAutoSessionTracking: false, // GlitchTip does not support sessions
  // Attach the build/release so crashes are traceable to a specific build.
  release: __DEV__ ? 'dev' : 'release',
  // Scrub anything that looks like a credential before it leaves the device.
  beforeSend(event) {
    if (event.request?.headers) {
      for (const name of Object.keys(event.request.headers)) {
        if (/authorization|cookie|api[-_]?key/i.test(name)) {
          delete event.request.headers[name];
        }
      }
    }
    return event;
  },
});

function parseAuthParams(url: string, parsed: ReturnType<typeof Linking.parse>) {
  const queryParams = parsed.queryParams ?? {};

  const code = typeof queryParams.code === 'string' ? queryParams.code : undefined;
  const type = typeof queryParams.type === 'string' ? queryParams.type : undefined;

  // Supabase can also put tokens in the URL fragment.
  const fragment = url.split('#')[1] ?? '';
  const fragmentParams = new URLSearchParams(fragment);
  const accessToken = fragmentParams.get('access_token') ?? undefined;
  const refreshToken = fragmentParams.get('refresh_token') ?? undefined;
  const fragmentType = fragmentParams.get('type') ?? undefined;

  return {
    code,
    type: type ?? fragmentType ?? undefined,
    accessToken,
    refreshToken,
  };
}

function isResetPasswordRoute(parsed: ReturnType<typeof Linking.parse>): boolean {
  const path = (parsed.path ?? '').replace(/^\/+|\/+$/g, '');
  return path === 'reset-password';
}

async function handleAuthUrl(url: string): Promise<'recovery' | 'handled' | 'ignored'> {
  const parsed = Linking.parse(url);
  if (!isResetPasswordRoute(parsed)) {
    return 'ignored';
  }

  const { code, type, accessToken, refreshToken } = parseAuthParams(url, parsed);

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return 'ignored';
    }
    return type === 'recovery' ? 'recovery' : 'handled';
  }

  if (accessToken && refreshToken && type === 'recovery') {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    if (error) {
      return 'ignored';
    }
    return 'recovery';
  }

  return 'ignored';
}

function AuthLinkHandler() {
  const router = useRouter();

  useEffect(() => {
    const onUrl = async ({ url }: { url: string }) => {
      const result = await handleAuthUrl(url);
      if (result === 'recovery') {
        router.replace('/reset-password');
      }
    };

    const subscription = Linking.addEventListener('url', onUrl);

    void Linking.getInitialURL().then((url) => {
      if (url) void onUrl({ url });
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        router.replace('/reset-password');
      }
    });

    return () => {
      subscription.remove();
      authSub.subscription.unsubscribe();
    };
  }, [router]);

  return null;
}

function RootLayoutContent() {
  const theme = useTheme();
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.background,
        }}
      >
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={statusBarStyle(theme)} />
      <AuthLinkHandler />
      <Toast />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
    </>
  );
}

function RootLayout() {
  return (
    <ErrorBoundary fallbackTitle="app">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <RootLayoutContent />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default Sentry.wrap(RootLayout);

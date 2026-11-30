import { Stack } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';

// Layout for authentication screens.
export default function AuthLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.background },
      }}
    />
  );
}

import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Ionicons } from '@expo/vector-icons';

import { useIsOfflineFallback } from '@/data/useMonuments';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Thin banner shown when monument data is coming from the local seed/offline
 * fallback instead of a live Supabase fetch. It does not block the screen —
 * the data is still useful, the user just knows it may be stale.
 */
export function OfflineBanner() {
  const theme = useTheme();
  const { isFallback } = useIsOfflineFallback();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  if (!isFallback) return null;

  return (
    <View style={styles.banner} accessibilityRole="status">
      <Ionicons name="cloud-offline-outline" size={18} color={theme.colors.text} />
      <Text style={[styles.text, { color: theme.colors.text }]}>
        You’re offline — showing saved data. Some details may be out of date.
      </Text>
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: theme.colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.border,
    },
    text: {
      ...theme.typography.caption,
      flex: 1,
    },
  });
}
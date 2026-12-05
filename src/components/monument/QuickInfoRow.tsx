import { MaterialIcons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Monument, MonumentDetail } from '@/data/monuments';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  monument: Monument;
  detail?: MonumentDetail;
};

export function QuickInfoRow({ monument, detail }: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const items: {
    key: string;
    icon: 'schedule' | 'payments' | 'wb-sunny' | 'hourglass-top';
    label: string;
    value: string;
  }[] = [
    {
      key: 'timings',
      icon: 'schedule',
      label: 'Timings',
      value: monument.timings ?? detail?.timings ?? '',
    },
    {
      key: 'fee',
      icon: 'payments',
      label: 'Entry Fee',
      value: monument.entryFee ?? detail?.entryFee ?? '',
    },
    {
      key: 'best',
      icon: 'wb-sunny',
      label: 'Best Time',
      value: monument.bestTime ?? detail?.bestTime ?? '',
    },
    {
      key: 'duration',
      icon: 'hourglass-top',
      label: 'Duration',
      value: monument.duration ?? detail?.duration ?? '',
    },
  ];
  const visibleItems = items.filter((item) => item.value.trim().length > 0);

  // Show only the cards that have real data; hide the row if none do.
  if (visibleItems.length === 0) {
    return null;
  }

  return (
    <View style={styles.quickRow}>
      {visibleItems.map((item) => (
        <View key={item.key} style={styles.quickCard}>
          <MaterialIcons
            name={item.icon}
            size={18}
            color={theme.colors.primary}
          />
          <Text
            style={[
              theme.typography.labelSm,
              { color: theme.colors.onSurfaceVariant, marginTop: 4 },
            ]}
          >
            {item.label}
          </Text>
          <Text
            style={[
              theme.typography.bodySmStrong,
              { color: theme.colors.onSurface, marginTop: 2, textAlign: 'center' },
            ]}
          >
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    quickRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.lg,
    },
    quickCard: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 6,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceContainerLow,
    },
  });
}

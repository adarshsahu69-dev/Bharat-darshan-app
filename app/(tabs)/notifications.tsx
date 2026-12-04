import { MaterialIcons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/ThemeProvider';

export default function NotificationsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaView
        edges={['top']}
        style={{ backgroundColor: theme.colors.surface }}
      >
        <View style={styles.header}>
          <Text
            style={[theme.typography.headlineSm, { color: theme.colors.secondary }]}
          >
            Notifications
          </Text>
          <Text
            style={[
              theme.typography.bodySm,
              { color: theme.colors.onSurfaceVariant, marginTop: 2 },
            ]}
          >
            Updates about your trips and saved places
          </Text>
        </View>
      </SafeAreaView>

      <View style={styles.emptyWrap}>
        <View style={styles.iconWrap}>
          <MaterialIcons
            name="notifications-none"
            size={36}
            color={theme.colors.primary}
          />
        </View>
        <Text
          style={[
            theme.typography.headlineSm,
            { color: theme.colors.secondary, textAlign: 'center' },
          ]}
        >
          No notifications yet
        </Text>
        <Text
          style={[
            theme.typography.bodyMd,
            {
              color: theme.colors.onSurfaceVariant,
              textAlign: 'center',
              marginTop: theme.spacing.xs,
              maxWidth: 280,
            },
          ]}
        >
          When there&apos;s something new, you&apos;ll see it here.
        </Text>
      </View>
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    header: {
      paddingHorizontal: theme.spacing.page,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: `${theme.colors.outlineVariant}4D`,
    },
    emptyWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.page,
      backgroundColor: theme.colors.background,
    },
    iconWrap: {
      width: 80,
      height: 80,
      borderRadius: 40,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainer,
      marginBottom: theme.spacing.md,
    },
  });
}

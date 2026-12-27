import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useUiStore } from '@/store/uiStore';
import { useTheme } from '@/theme/ThemeProvider';

const AUTO_CLEAR_MS = 3000;

/**
 * Global toast shown when a save fails and the optimistic change is rolled
 * back. Auto-clears after AUTO_CLEAR_MS.
 */
export function Toast() {
  const theme = useTheme();
  const message = useUiStore((state) => state.message);
  const [visible, setVisible] = useState(false);
  const styles = useMemo(() => makeStyles(theme), [theme]);

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }
    setVisible(true);
    const timer = setTimeout(() => {
      useUiStore.getState().clearMessage();
    }, AUTO_CLEAR_MS);
    return () => clearTimeout(timer);
  }, [message]);

  if (!visible || !message) {
    return null;
  }

  return (
    <View style={[styles.toast, { backgroundColor: theme.colors.primary }]}>
      <Text style={styles.message}>{message}</Text>
      <Pressable
        onPress={() => useUiStore.getState().clearMessage()}
        hitSlop={8}
        style={styles.close}
      >
        <Text style={styles.closeText}>✕</Text>
      </Pressable>
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    toast: {
      position: 'absolute',
      left: theme.spacing.page,
      right: theme.spacing.page,
      top: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radii.card,
      backgroundColor: theme.colors.primary,
      elevation: 4,
    },
    message: {
      flex: 1,
      color: theme.colors.onPrimary,
      fontFamily: theme.typography.label.fontFamily,
      fontSize: theme.typography.caption.fontSize,
    },
    close: {
      marginLeft: theme.spacing.md,
      padding: theme.spacing.xs,
    },
    closeText: {
      color: theme.colors.onPrimary,
      fontSize: theme.typography.caption.fontSize,
    },
  });
}

import React, { Component, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import * as Sentry from '@sentry/react-native';

import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  children: ReactNode;
  /** Optional label shown in the fallback UI (e.g. screen name). */
  fallbackTitle?: string;
};

type State = { hasError: boolean; error: Error | null };

/**
 * Catches rendering errors so a single broken screen never blanks the app.
 * Reports the error to Sentry and shows a friendly, themed fallback with a
 * retry button that re-renders the subtree.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Report to Sentry (GlitchTip). `componentStack` is the useful part for
    // React render errors.
    Sentry.captureException(error, {
      extra: {
        componentStack: info.componentStack ?? undefined,
        fallbackTitle: this.props.fallbackTitle ?? 'app',
      },
      tags: { boundary: this.props.fallbackTitle ?? 'app' },
    });
  }

  reset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return <ErrorFallback onRetry={this.reset} title={this.props.fallbackTitle} />;
  }
}

function ErrorFallback({
  onRetry,
  title,
}: {
  onRetry: () => void;
  title?: string;
}) {
  const theme = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Text style={[theme.typography.headlineLgMobile, { color: theme.colors.text }]}>
          {title ? `Something went wrong in ${title}` : 'Something went wrong'}
        </Text>
        <Text style={[theme.typography.body, { color: theme.colors.textMuted }]}>
          The screen hit an unexpected error. Your trip data is safe — try again
          or go back to Home.
        </Text>
        <Pressable
          onPress={onRetry}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.colors.primary, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={[theme.typography.label, { color: theme.colors.onPrimary }]}>
            Try again
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    maxWidth: 420,
    width: '100%',
    borderRadius: 18,
    borderWidth: 1,
    padding: 24,
    gap: 12,
    alignItems: 'center',
  },
  button: {
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 999,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
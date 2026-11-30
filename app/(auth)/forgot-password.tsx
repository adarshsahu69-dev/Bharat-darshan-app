import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/theme/ThemeProvider';

// Simple email format check.
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function ForgotPasswordScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async () => {
    setEmailError('');
    setFormError('');
    setSuccessMessage('');

    if (!email.trim()) {
      setEmailError('Email is required.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setSubmitting(true);
    const { error } = await resetPassword(email);
    setSubmitting(false);

    if (error) {
      setFormError(error);
      return;
    }

    setSuccessMessage(
      'If an account exists for this email, a password reset link has been sent.',
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.brand}>Bharat Darshan</Text>
          <Text style={styles.title}>Reset password</Text>
          <Text style={styles.subtitle}>
            Enter your email and we&apos;ll send you a reset link.
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            accessibilityLabel="Email"
            style={styles.input}
          />
          {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send Reset Link"
            onPress={handleReset}
            disabled={submitting}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !submitting && { opacity: 0.9 },
              submitting && { opacity: 0.7 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <Text style={styles.primaryButtonText}>Send Reset Link</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Back to sign in"
            onPress={() =>
              router.replace({
                pathname: '/(auth)/login',
                params: typeof redirect === 'string' ? { redirect } : {},
              })
            }
            style={({ pressed }) => [styles.secondaryLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.secondaryLinkText}>Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
    content: {
      padding: theme.spacing.page,
      paddingTop: theme.spacing.xxl,
      paddingBottom: theme.spacing.section,
    },
    brand: {
      ...theme.typography.brand,
      color: theme.colors.primary,
      marginBottom: theme.spacing.xl,
    },
    title: {
      ...theme.typography.headlineLg,
      color: theme.colors.secondary,
    },
    subtitle: {
      ...theme.typography.bodyMd,
      color: theme.colors.onSurfaceVariant,
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.xl,
    },
    label: {
      ...theme.typography.labelMd,
      color: theme.colors.onSurfaceVariant,
      textTransform: 'uppercase',
      marginBottom: theme.spacing.xs,
    },
    input: {
      ...theme.typography.bodyMd,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}80`,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surfaceContainerLow,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      color: theme.colors.onSurface,
      minHeight: 44,
    },
    errorText: {
      ...theme.typography.bodySm,
      color: theme.colors.error,
      marginTop: theme.spacing.xs,
    },
    formError: {
      ...theme.typography.bodySm,
      color: theme.colors.error,
      marginTop: theme.spacing.sm,
    },
    successText: {
      ...theme.typography.bodySm,
      color: theme.colors.success,
      marginTop: theme.spacing.sm,
    },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.chip,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      marginTop: theme.spacing.lg,
      ...theme.shadows.warmSoft,
    },
    primaryButtonText: {
      ...theme.typography.labelMd,
      color: theme.colors.onPrimary,
      fontWeight: '700',
    },
    secondaryLink: {
      alignItems: 'center',
      marginTop: theme.spacing.lg,
      minHeight: 44,
      justifyContent: 'center',
    },
    secondaryLinkText: {
      ...theme.typography.labelMd,
      color: theme.colors.primary,
    },
  });
}

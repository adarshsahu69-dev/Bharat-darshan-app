import { useRouter } from 'expo-router';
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

import { ScreenHeader } from '@/components/ScreenHeader';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/ThemeProvider';

export default function ResetPasswordScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSave = async () => {
    setPasswordError('');
    setConfirmError('');
    setFormError('');
    setSuccess('');

    let ok = true;
    if (!password) {
      setPasswordError('Password is required.');
      ok = false;
    } else if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      ok = false;
    }
    if (!confirm) {
      setConfirmError('Please confirm your password.');
      ok = false;
    } else if (confirm !== password) {
      setConfirmError('Passwords do not match.');
      ok = false;
    }
    if (!ok) return;

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('network') || lower.includes('fetch')) {
        setFormError('No internet connection. Please check your network and try again.');
      } else {
        setFormError(error.message || 'Could not reset password. Please try again.');
      }
      return;
    }

    setSuccess('Password updated successfully. You can now sign in.');
    setPassword('');
    setConfirm('');
    setTimeout(() => {
      router.replace('/(tabs)');
    }, 1200);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScreenHeader title="Reset Password" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.subtitle}>
            Enter your new password below.
          </Text>

          <Text style={styles.label}>New password</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="At least 8 characters"
            placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
            secureTextEntry
            textContentType="newPassword"
            accessibilityLabel="New password"
            style={styles.input}
          />
          {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}

          <Text style={[styles.label, { marginTop: theme.spacing.md }]}>Confirm password</Text>
          <TextInput
            value={confirm}
            onChangeText={setConfirm}
            placeholder="Re-enter your password"
            placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
            secureTextEntry
            textContentType="newPassword"
            accessibilityLabel="Confirm password"
            style={styles.input}
          />
          {confirmError ? <Text style={styles.errorText}>{confirmError}</Text> : null}

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          {success ? <Text style={styles.successText}>{success}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Update password"
            onPress={handleSave}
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
              <Text style={styles.primaryButtonText}>Update Password</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.spacing.page, paddingBottom: theme.spacing.section },
    subtitle: {
      ...theme.typography.bodyMd,
      color: theme.colors.onSurfaceVariant,
      marginBottom: theme.spacing.lg,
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
    errorText: { ...theme.typography.bodySm, color: theme.colors.error, marginTop: theme.spacing.xs },
    formError: { ...theme.typography.bodySm, color: theme.colors.error, marginTop: theme.spacing.md },
    successText: { ...theme.typography.bodySm, color: theme.colors.success, marginTop: theme.spacing.md },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.chip,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      marginTop: theme.spacing.lg,
    },
    primaryButtonText: { ...theme.typography.labelMd, color: theme.colors.onPrimary, fontWeight: '700' },
  });
}

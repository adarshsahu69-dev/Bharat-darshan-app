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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/ScreenHeader';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/ThemeProvider';

export default function ChangePasswordScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { user } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentPasswordError, setCurrentPasswordError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSave = async () => {
    setCurrentPasswordError('');
    setPasswordError('');
    setConfirmError('');
    setFormError('');
    setSuccess('');

    let ok = true;
    if (!currentPassword) {
      setCurrentPasswordError('Current password is required.');
      ok = false;
    }
    if (!password) {
      setPasswordError('New password is required.');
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

    const email = user?.email;
    if (!email) {
      setFormError('Could not verify your account. Please sign in again.');
      return;
    }

    setSubmitting(true);

    // Verify the current password before allowing a password change.
    const { error: verifyError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });
    if (verifyError) {
      setSubmitting(false);
      const lower = verifyError.message.toLowerCase();
      if (lower.includes('invalid login credentials')) {
        setCurrentPasswordError('Current password is incorrect.');
      } else if (lower.includes('network') || lower.includes('fetch')) {
        setFormError('No internet connection. Please check your network and try again.');
      } else {
        setFormError(verifyError.message || 'Could not verify current password.');
      }
      return;
    }

    const { error } = await supabase.auth.updateUser({ password });
    setSubmitting(false);

    if (error) {
      const lower = error.message.toLowerCase();
      if (lower.includes('network') || lower.includes('fetch')) {
        setFormError('No internet connection. Please check your network and try again.');
      } else {
        setFormError(error.message || 'Could not update password. Please try again.');
      }
      return;
    }

    setSuccess('Password updated successfully.');
    setCurrentPassword('');
    setPassword('');
    setConfirm('');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScreenHeader title="Change Password" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.field}>
            <Text style={styles.label}>Current password</Text>
            <TextInput
              value={currentPassword}
              onChangeText={setCurrentPassword}
              placeholder="Enter your current password"
              placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
              secureTextEntry
              textContentType="password"
              accessibilityLabel="Current password"
              style={styles.input}
            />
            {currentPasswordError ? <Text style={styles.errorText}>{currentPasswordError}</Text> : null}
          </View>

          <View style={styles.field}>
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
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Confirm password</Text>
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
          </View>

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
    field: { marginBottom: theme.spacing.md },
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
    formError: { ...theme.typography.bodySm, color: theme.colors.error, marginBottom: theme.spacing.md },
    successText: { ...theme.typography.bodySm, color: theme.colors.success, marginBottom: theme.spacing.md },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.chip,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      marginTop: theme.spacing.sm,
    },
    primaryButtonText: { ...theme.typography.labelMd, color: theme.colors.onPrimary, fontWeight: '700' },
  });
}

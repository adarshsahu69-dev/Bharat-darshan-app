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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/theme/ThemeProvider';

// Simple email format check.
function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export default function SignUpScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const { signUp } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    let ok = true;
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmError('');
    setFormError('');
    setSuccessMessage('');

    if (!name.trim()) {
      setNameError('Name is required.');
      ok = false;
    }

    if (!email.trim()) {
      setEmailError('Email is required.');
      ok = false;
    } else if (!isValidEmail(email)) {
      setEmailError('Enter a valid email address.');
      ok = false;
    }

    if (!password) {
      setPasswordError('Password is required.');
      ok = false;
    } else if (password.length < 8) {
      setPasswordError('Password must be at least 8 characters.');
      ok = false;
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your password.');
      ok = false;
    } else if (confirmPassword !== password) {
      setConfirmError('Passwords do not match.');
      ok = false;
    }

    return ok;
  };

  const handleSignUp = async () => {
    if (!validate()) return;
    setSubmitting(true);
    const { error, needsEmailConfirmation } = await signUp(name, email, password);
    setSubmitting(false);

    if (error) {
      setFormError(error);
      return;
    }

    if (needsEmailConfirmation) {
      // Email confirmation is enabled in Supabase; user must confirm before signing in.
      setSuccessMessage(
        'Account created. Please check your email to confirm your account, then sign in.',
      );
      return;
    }

    // Session is active; return to the intended page.
    const target =
      typeof redirect === 'string' && redirect.startsWith('/')
        ? redirect
        : '/(tabs)';
    router.replace(target);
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
          <Text style={styles.title}>Create account</Text>
          <Text style={styles.subtitle}>Join to save places and plan your trips.</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
              autoCapitalize="words"
              textContentType="name"
              accessibilityLabel="Name"
              style={styles.input}
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          <View style={styles.field}>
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
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
              secureTextEntry
              textContentType="newPassword"
              accessibilityLabel="Password"
              style={styles.input}
            />
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Confirm password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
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
          {successMessage ? <Text style={styles.successText}>{successMessage}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create Account"
            onPress={handleSignUp}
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
              <Text style={styles.primaryButtonText}>Create Account</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Sign in"
            onPress={() =>
              router.replace({
                pathname: '/(auth)/login',
                params: typeof redirect === 'string' ? { redirect } : {},
              })
            }
            style={({ pressed }) => [styles.secondaryLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.secondaryLinkText}>
              Already have an account? <Text style={styles.secondaryLinkAccent}>Sign in</Text>
            </Text>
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
    errorText: {
      ...theme.typography.bodySm,
      color: theme.colors.error,
      marginTop: theme.spacing.xs,
    },
    formError: {
      ...theme.typography.bodySm,
      color: theme.colors.error,
      marginBottom: theme.spacing.md,
    },
    successText: {
      ...theme.typography.bodySm,
      color: theme.colors.success,
      marginBottom: theme.spacing.md,
    },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.chip,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      marginTop: theme.spacing.sm,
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
      ...theme.typography.bodyMd,
      color: theme.colors.onSurfaceVariant,
    },
    secondaryLinkAccent: {
      color: theme.colors.primary,
      fontWeight: '600',
    },
  });
}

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

export default function LoginScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const { signIn } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    let ok = true;
    setEmailError('');
    setPasswordError('');
    setFormError('');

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

    return ok;
  };

  const handleSignIn = async () => {
    if (!validate()) return;
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);

    if (error) {
      setFormError(error);
      return;
    }

    // Go back to the page the user wanted, or home.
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
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to save places and plan trips.</Text>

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
              placeholder="Enter your password"
              placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
              secureTextEntry
              textContentType="password"
              accessibilityLabel="Password"
              style={styles.input}
            />
            {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
          </View>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Forgot password"
            onPress={() =>
              router.push({
                pathname: '/(auth)/forgot-password',
                params: typeof redirect === 'string' ? { redirect } : {},
              })
            }
            style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.linkText}>Forgot password?</Text>
          </Pressable>

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign In"
            onPress={handleSignIn}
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
              <Text style={styles.primaryButtonText}>Sign In</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Create account"
            onPress={() =>
              router.push({
                pathname: '/(auth)/signup',
                params: typeof redirect === 'string' ? { redirect } : {},
              })
            }
            style={({ pressed }) => [styles.secondaryLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.secondaryLinkText}>
              New here? <Text style={styles.secondaryLinkAccent}>Create account</Text>
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Continue as guest"
            onPress={() => router.replace('/(tabs)')}
            style={({ pressed }) => [styles.guestLink, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.guestLinkText}>Continue as guest</Text>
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
    linkRow: {
      alignSelf: 'flex-end',
      marginBottom: theme.spacing.lg,
      minHeight: 44,
      justifyContent: 'center',
    },
    linkText: {
      ...theme.typography.labelMd,
      color: theme.colors.primary,
    },
    primaryButton: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.chip,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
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
    guestLink: {
      alignItems: 'center',
      marginTop: theme.spacing.sm,
      minHeight: 44,
      justifyContent: 'center',
    },
    guestLinkText: {
      ...theme.typography.labelMd,
      color: theme.colors.onSurfaceVariant,
    },
  });
}

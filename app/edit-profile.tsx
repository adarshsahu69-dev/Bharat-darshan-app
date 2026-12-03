import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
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

const MAX_NAME_LENGTH = 30;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  const first = parts[0][0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return `${first}${second}`.toUpperCase() || 'U';
}

export default function EditProfileScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const { user } = useAuth();

  const currentName =
    (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    '';
  const [name, setName] = useState(currentName);
  const [nameError, setNameError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  // Current avatar from Supabase Storage.
  const avatarUrl = user?.id
    ? supabase.storage.from('avatars').getPublicUrl(`${user.id}/avatar.jpg`).data.publicUrl
    : null;
  const avatarVersion =
    typeof user?.user_metadata?.avatar_updated_at === 'string'
      ? user.user_metadata.avatar_updated_at
      : '';
  const remoteAvatar = avatarUrl
    ? `${avatarUrl}?v=${encodeURIComponent(avatarVersion)}`
    : null;
  const previewUri = photoUri ?? remoteAvatar;
  const showPhoto = Boolean(previewUri) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [previewUri]);

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const uriExt = asset.uri.split('.').pop()?.toLowerCase().split('?')[0];
      const extMime =
        uriExt === 'png'
          ? 'image/png'
          : uriExt === 'webp'
            ? 'image/webp'
            : uriExt === 'jpg' || uriExt === 'jpeg'
              ? 'image/jpeg'
              : undefined;
      const mimeType = asset.mimeType?.toLowerCase() ?? extMime;
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!mimeType || !allowedTypes.includes(mimeType)) {
        setFormError('Please choose a JPEG, PNG, or WebP image.');
        return;
      }
      const base64 = asset.base64;
      if (!base64) {
        setFormError('Could not read the photo. Please pick it again.');
        return;
      }
      if (base64.length * 0.75 > 2 * 1024 * 1024) {
        setFormError('Image must be 2 MB or smaller.');
        return;
      }
      setPhotoUri(asset.uri);
      setPhotoBase64(base64);
      setPhotoMimeType(mimeType);
      setFormError('');
    } catch {
      setFormError('Could not open photo library. Please try again.');
    }
  };

  const uploadAvatar = async (userId: string, base64: string, mimeType: string) => {
    const arrayBuffer = decode(base64);
    if (arrayBuffer.byteLength === 0) {
      throw new Error('Could not read the photo. Please pick it again.');
    }

    const { error } = await supabase.storage
      .from('avatars')
      .upload(`${userId}/avatar.jpg`, arrayBuffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (error) throw error;
  };

  const handleSave = async () => {
    if (!user) return;
    setNameError('');
    setFormError('');

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Name is required.');
      return;
    }

    setSaving(true);
    try {
      // Upload new photo if the user picked one.
      if (photoBase64 && photoMimeType) {
        await uploadAvatar(user.id, photoBase64, photoMimeType);
      }

      // Update name (and avatar cache-busting timestamp) in user metadata.
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: trimmed.slice(0, MAX_NAME_LENGTH),
          ...(photoUri ? { avatar_updated_at: new Date().toISOString() } : {}),
        },
      });
      if (error) throw error;

      router.back();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save profile.';
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <ScreenHeader title="Edit Profile" />
        <View style={styles.centered}>
          <Text style={[theme.typography.bodyMd, { color: theme.colors.onSurfaceVariant }]}>
            Please sign in to edit your profile.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScreenHeader title="Edit Profile" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.avatarSection}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change photo"
              onPress={pickPhoto}
              style={({ pressed }) => [styles.avatarPressable, pressed && { opacity: 0.85 }]}
            >
              <View style={styles.avatar}>
                {showPhoto && previewUri ? (
                  <Image
                    source={{ uri: previewUri }}
                    style={styles.avatarImage}
                    contentFit="cover"
                    onError={() => setImageError(true)}
                  />
                ) : (
                  <Text style={[theme.typography.headlineLg, { color: theme.colors.primary }]}>
                    {getInitials(name || currentName || 'U')}
                  </Text>
                )}
              </View>
              <View style={styles.avatarBadge}>
                <MaterialIcons name="photo-camera" size={14} color={theme.colors.onPrimary} />
              </View>
            </Pressable>
            <Text style={[theme.typography.bodySm, { color: theme.colors.onSurfaceVariant, marginTop: theme.spacing.sm }]}>
              Tap to change photo
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Name</Text>
            <TextInput
              value={name}
              onChangeText={(text) => setName(text.slice(0, MAX_NAME_LENGTH))}
              placeholder="Your name"
              placeholderTextColor={`${theme.colors.onSurfaceVariant}80`}
              autoCapitalize="words"
              accessibilityLabel="Name"
              style={styles.input}
            />
            {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
          </View>

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save profile"
            onPress={handleSave}
            disabled={saving}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !saving && { opacity: 0.9 },
              saving && { opacity: 0.7 },
            ]}
          >
            {saving ? (
              <ActivityIndicator color={theme.colors.onPrimary} />
            ) : (
              <Text style={styles.primaryButtonText}>Save</Text>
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
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.page },
    avatarSection: { alignItems: 'center', marginBottom: theme.spacing.xl },
    avatarPressable: { position: 'relative' },
    avatar: {
      width: 96,
      height: 96,
      borderRadius: 48,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primaryContainer,
      borderWidth: 2,
      borderColor: `${theme.colors.primary}33`,
      overflow: 'hidden',
    },
    avatarImage: { width: 96, height: 96 },
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.colors.background,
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
    errorText: { ...theme.typography.bodySm, color: theme.colors.error, marginTop: theme.spacing.xs },
    formError: { ...theme.typography.bodySm, color: theme.colors.error, marginBottom: theme.spacing.md },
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

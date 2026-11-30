import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  size?: number;
  accessibilityLabel?: string;
  onPress?: () => void;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  const first = parts[0][0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return `${first}${second}`.toUpperCase() || 'U';
}

export function ProfileAvatarButton({
  size = 40,
  accessibilityLabel = 'Open profile',
  onPress,
}: Props) {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [imageError, setImageError] = useState(false);
  const styles = useMemo(() => makeStyles(theme, size), [theme, size]);

  // Build avatar URL for logged-in users.
  const avatarUrl = user?.id
    ? supabase.storage.from('avatars').getPublicUrl(`${user.id}/avatar.jpg`).data.publicUrl
    : null;
  const avatarVersion =
    typeof user?.user_metadata?.avatar_updated_at === 'string'
      ? user.user_metadata.avatar_updated_at
      : '';
  const avatarSrc = avatarUrl
    ? `${avatarUrl}?v=${encodeURIComponent(avatarVersion)}`
    : null;

  useEffect(() => {
    setImageError(false);
  }, [avatarSrc]);

  const displayName =
    (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name.trim()) ||
    user?.email?.split('@')[0] ||
    '';
  const initials = useMemo(() => getInitials(displayName), [displayName]);
  const showPhoto = Boolean(user) && Boolean(avatarSrc) && !imageError;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress ?? (() => router.push('/profile'))}
      hitSlop={8}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
    >
      {showPhoto && avatarSrc ? (
        <Image
          source={{ uri: avatarSrc }}
          style={styles.image}
          contentFit="cover"
          onError={() => setImageError(true)}
          transition={100}
        />
      ) : user ? (
        <View style={styles.fallback}>
          <Text style={[theme.typography.labelMdBold, styles.text]}>{initials}</Text>
        </View>
      ) : (
        <View style={styles.fallback}>
          <MaterialIcons
            name="person-outline"
            size={Math.max(18, Math.round(size * 0.55))}
            color={theme.colors.primary}
          />
        </View>
      )}
    </Pressable>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>, size: number) {
  return StyleSheet.create({
    button: {
      width: size,
      height: size,
      borderRadius: size / 2,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primaryContainer,
      borderWidth: 1,
      borderColor: `${theme.colors.primary}33`,
    },
    image: {
      width: size,
      height: size,
    },
    fallback: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: {
      color: theme.colors.primary,
      fontSize: Math.max(12, Math.round(size * 0.35)),
      lineHeight: Math.max(16, Math.round(size * 0.45)),
    },
  });
}

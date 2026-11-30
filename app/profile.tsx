import { MaterialIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { ScreenHeader } from '@/components/ScreenHeader';
import { CONTACT_EMAIL } from '@/content/privacy';
import { fetchProfileStats } from '@/data/profileApi';
import { useMonuments } from '@/data/useMonuments';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/theme/ThemeProvider';

type RowProps = {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  danger?: boolean;
};

type ExploredState = {
  state: string;
  count: number;
};

// Get a short name to show in the avatar when there is no photo.
function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  const first = parts[0][0] ?? '';
  const second = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return `${first}${second}`.toUpperCase() || 'U';
}

export default function ProfileScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const { user, loading: authLoading, signOut } = useAuth();
  const { data: monuments } = useMonuments();

  const [statesOpen, setStatesOpen] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Load saved/trip stats from Supabase for the signed-in user only.
  const statsQuery = useQuery({
    queryKey: ['profile-stats', user?.id],
    enabled: Boolean(user?.id),
    queryFn: () => fetchProfileStats(user!.id),
  });

  const displayName =
    (typeof user?.user_metadata?.full_name === 'string' &&
      user.user_metadata.full_name.trim()) ||
    user?.email ||
    'User';
  const email = user?.email ?? '';
  const initials = useMemo(() => getInitials(displayName), [displayName]);

  // Build a public URL for the avatar stored in Supabase Storage.
  const avatarUrl = user?.id
    ? supabase.storage.from('avatars').getPublicUrl(`${user.id}/avatar.jpg`).data.publicUrl
    : null;
  const avatarVersion =
    typeof user?.user_metadata?.avatar_updated_at === 'string'
      ? user.user_metadata.avatar_updated_at
      : '';
  const avatarSrc = avatarUrl
    ? { uri: `${avatarUrl}?v=${encodeURIComponent(avatarVersion)}` }
    : null;
  const showPhoto = Boolean(avatarSrc) && !imageError;

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl, avatarVersion]);

  const exploredStates = useMemo<ExploredState[]>(() => {
    const stats = statsQuery.data;
    if (!stats) return [];
    const savedSet = new Set(stats.savedMonumentIds);
    const tripSet = new Set(stats.tripMonumentIds);
    const counts = new Map<string, number>();
    for (const monument of monuments ?? []) {
      if (savedSet.has(monument.id) || tripSet.has(monument.id)) {
        counts.set(monument.state, (counts.get(monument.state) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => a.state.localeCompare(b.state));
  }, [monuments, statsQuery.data]);

  const openFeedback = () => {
    const subject = encodeURIComponent('Bharat Darshan feedback');
    const body = encodeURIComponent('Hi Bharat Darshan team,\n\n');
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`).catch(() => {});
  };

  const handleSignOut = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account',
      'This will permanently delete your account. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleteBusy(true);
            const { error } = await supabase.functions.invoke('delete-user');
            setDeleteBusy(false);
            if (error) {
              Alert.alert(
                'Could not delete account',
                'Please try again later. If the problem continues, contact support.',
              );
              return;
            }
            await signOut();
          },
        },
      ],
    );
  };

  // While auth is loading, show a simple loading state.
  if (authLoading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Profile" />
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </View>
    );
  }

  // Guest view: prompt sign in, hide personal profile details.
  if (!user) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Profile" />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          <View style={styles.signInCard}>
            <MaterialIcons name="person-outline" size={36} color={theme.colors.primary} />
            <Text style={[theme.typography.headlineSm, styles.signInTitle]}>
              Sign in to save places and plan trips
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sign In / Create Account"
              onPress={() =>
                router.push({ pathname: '/(auth)/login', params: { redirect: '/profile' } })
              }
              style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.9 }]}
            >
              <Text style={styles.primaryButtonText}>Sign In / Create Account</Text>
            </Pressable>
          </View>

          <View style={styles.listCard}>
            <MenuRow icon="settings" label="Settings" onPress={() => router.push('/settings')} />
            <Divider />
            <MenuRow icon="privacy-tip" label="Privacy Policy" onPress={() => router.push('/privacy')} />
            <Divider />
            <MenuRow icon="info-outline" label="About Bharat Darshan" onPress={() => router.push('/about')} />
            <Divider />
            <MenuRow icon="mail-outline" label="Send Feedback" onPress={openFeedback} />
          </View>
        </ScrollView>
      </View>
    );
  }

  // Logged-in view.
  const stats = statsQuery.data;
  const statsLoading = statsQuery.isPending;
  const statsError = statsQuery.isError;

  const menuRows: RowProps[] = [
    { icon: 'settings', label: 'Settings', onPress: () => router.push('/settings') },
    { icon: 'lock-outline', label: 'Change Password', onPress: () => router.push('/change-password') },
    { icon: 'privacy-tip', label: 'Privacy Policy', onPress: () => router.push('/privacy') },
    { icon: 'info-outline', label: 'About Bharat Darshan', onPress: () => router.push('/about') },
    { icon: 'mail-outline', label: 'Send Feedback', onPress: openFeedback },
    { icon: 'logout', label: 'Log Out', onPress: handleSignOut },
  ];

  return (
    <View style={styles.root}>
      <ScreenHeader title="Profile" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.profileCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push('/edit-profile')}
            style={({ pressed }) => [styles.avatarPressable, pressed && { opacity: 0.85 }]}
          >
            <View style={styles.avatar}>
              {showPhoto && avatarSrc ? (
                <Image
                  source={avatarSrc}
                  style={styles.avatarImage}
                  contentFit="cover"
                  onError={() => setImageError(true)}
                  transition={100}
                />
              ) : (
                <Text style={[theme.typography.headlineLg, { color: theme.colors.primary }]}>
                  {initials}
                </Text>
              )}
            </View>
            <View style={styles.avatarBadge}>
              <MaterialIcons name="photo-camera" size={14} color={theme.colors.onPrimary} />
            </View>
          </Pressable>
          <Text style={[theme.typography.headlineSm, { color: theme.colors.secondary, marginTop: theme.spacing.md }]}>
            {displayName}
          </Text>
          <Text style={[theme.typography.bodySm, { color: theme.colors.onSurfaceVariant, marginTop: 2 }]}>
            {email}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push('/edit-profile')}
            hitSlop={8}
            style={({ pressed }) => [styles.editButton, pressed && { opacity: 0.85 }]}
          >
            <MaterialIcons name="edit" size={14} color={theme.colors.primary} />
            <Text style={[theme.typography.labelMd, { color: theme.colors.primary }]}>Edit</Text>
          </Pressable>
        </View>

        {statsLoading ? (
          <View style={styles.statsRow}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : statsError ? (
          <View style={styles.errorCard}>
            <Text style={[theme.typography.bodyMd, { color: theme.colors.onSurfaceVariant, textAlign: 'center' }]}>
              Could not load profile stats.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retry loading profile stats"
              onPress={() => statsQuery.refetch()}
              style={({ pressed }) => [styles.retryButton, pressed && { opacity: 0.9 }]}
            >
              <Text style={[theme.typography.labelMd, { color: theme.colors.onPrimary }]}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.statsRow}>
            <StatCard
              label="Places Saved"
              value={stats?.savedCount ?? 0}
              icon="bookmark"
              onPress={() => router.push('/(tabs)/saved')}
            />
            <StatCard
              label="Trips Planned"
              value={stats?.tripsPlanned ?? 0}
              icon="calendar-today"
              onPress={() => router.push('/(tabs)/trips')}
            />
            <StatCard
              label="States Explored"
              value={exploredStates.length}
              icon="map"
              onPress={() => setStatesOpen(true)}
            />
          </View>
        )}

        <View style={styles.listCard}>
          {menuRows.map((row, index) => (
            <View key={row.label}>
              <MenuRow {...row} />
              {index < menuRows.length - 1 ? <Divider /> : null}
            </View>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete Account"
          onPress={handleDeleteAccount}
          disabled={deleteBusy}
          style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.85 }]}
        >
          {deleteBusy ? (
            <ActivityIndicator color={theme.colors.error} />
          ) : (
            <Text style={[theme.typography.labelMd, { color: theme.colors.error }]}>Delete Account</Text>
          )}
        </Pressable>
      </ScrollView>

      <BottomSheet
        visible={statesOpen}
        onClose={() => setStatesOpen(false)}
        title="States explored"
        subtitle="From places you saved or added to trips"
      >
        {exploredStates.length === 0 ? (
          <View style={styles.emptyStates}>
            <MaterialIcons name="explore" size={32} color={theme.colors.outline} />
            <Text style={[theme.typography.bodyMd, { color: theme.colors.onSurfaceVariant, textAlign: 'center', marginTop: theme.spacing.sm }]}>
              No states explored yet.
            </Text>
          </View>
        ) : (
          <View style={styles.stateList}>
            {exploredStates.map((item) => (
              <Pressable
                key={item.state}
                accessibilityRole="button"
                accessibilityLabel={`${item.state}, ${item.count} places`}
                onPress={() => {
                  setStatesOpen(false);
                  router.push({ pathname: '/(tabs)/explore', params: { state: item.state } });
                }}
                style={({ pressed }) => [
                  styles.stateRow,
                  pressed && { backgroundColor: theme.colors.surfaceContainerLow },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[theme.typography.bodyMd, { color: theme.colors.onSurface }]}>{item.state}</Text>
                  <Text style={[theme.typography.bodySm, { color: theme.colors.onSurfaceVariant, marginTop: 1 }]}>
                    {item.count} {item.count === 1 ? 'place' : 'places'}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
              </Pressable>
            ))}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

function MenuRow({ icon, label, onPress, accessibilityLabel, danger }: RowProps) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const color = danger ? theme.colors.error : theme.colors.onSurface;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.colors.surfaceContainerLow }]}
    >
      <View style={styles.rowIcon}>
        <MaterialIcons name={icon} size={20} color={danger ? theme.colors.error : theme.colors.primary} />
      </View>
      <Text style={[theme.typography.bodyMd, { color, flex: 1 }]}>{label}</Text>
      <MaterialIcons name="chevron-right" size={20} color={theme.colors.outline} />
    </Pressable>
  );
}

function Divider() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return <View style={styles.divider} />;
}

function StatCard({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: number;
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
}) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.statCard, pressed && { opacity: 0.85 }]}
    >
      <MaterialIcons name={icon} size={18} color={theme.colors.primary} />
      <Text style={[theme.typography.headlineSm, { color: theme.colors.secondary, marginTop: 6 }]}>
        {value}
      </Text>
      <Text style={[theme.typography.labelSm, { color: theme.colors.onSurfaceVariant, marginTop: 2, textAlign: 'center' }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function SkeletonCard() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return <View style={styles.skeletonCard} />;
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    content: { padding: theme.spacing.page, paddingBottom: theme.spacing.section, gap: theme.spacing.lg },
    centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    signInCard: {
      alignItems: 'center',
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radii.card,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}66`,
      gap: theme.spacing.md,
    },
    signInTitle: { color: theme.colors.secondary, textAlign: 'center' },
    primaryButton: {
      marginTop: theme.spacing.sm,
      paddingHorizontal: theme.spacing.xl,
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.primary,
      minHeight: 44,
      justifyContent: 'center',
    },
    primaryButtonText: { ...theme.typography.labelMd, color: theme.colors.onPrimary, fontWeight: '700' },
    profileCard: {
      alignItems: 'center',
      paddingVertical: theme.spacing.xl,
      paddingHorizontal: theme.spacing.lg,
      borderRadius: theme.radii.card,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}66`,
    },
    avatarPressable: { position: 'relative' },
    avatar: {
      width: 88,
      height: 88,
      borderRadius: 44,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primaryContainer,
      borderWidth: 2,
      borderColor: `${theme.colors.primary}33`,
      overflow: 'hidden',
    },
    avatarImage: { width: 88, height: 88 },
    avatarBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: theme.colors.surfaceContainerLow,
    },
    editButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: theme.spacing.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.surfaceContainer,
      minHeight: 36,
    },
    statsRow: { flexDirection: 'row', gap: theme.spacing.sm },
    statCard: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: theme.spacing.md,
      paddingHorizontal: theme.spacing.xs,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}66`,
      minHeight: 96,
    },
    skeletonCard: {
      flex: 1,
      height: 96,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surfaceContainerHigh,
    },
    errorCard: {
      alignItems: 'center',
      padding: theme.spacing.lg,
      borderRadius: theme.radii.default,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}66`,
      gap: theme.spacing.md,
    },
    retryButton: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.primary,
      minHeight: 44,
      justifyContent: 'center',
    },
    listCard: {
      borderRadius: theme.radii.card,
      backgroundColor: theme.colors.surfaceContainerLow,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}66`,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.md,
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: 14,
      minHeight: 52,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.surfaceContainer,
    },
    divider: { height: 1, backgroundColor: `${theme.colors.outlineVariant}66`, marginLeft: 68 },
    deleteButton: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      borderRadius: theme.radii.chip,
      borderWidth: 1,
      borderColor: `${theme.colors.error}66`,
      minHeight: 44,
    },
    emptyStates: { alignItems: 'center', paddingVertical: theme.spacing.lg },
    stateList: { gap: 2 },
    stateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: theme.spacing.sm,
      borderRadius: theme.radii.default,
      minHeight: 52,
    },
  });
}

import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryChip } from '@/components/CategoryChip';
import { EmptyState } from '@/components/EmptyState';
import { ExploreCard } from '@/components/ExploreCard';
import { ProfileAvatarButton } from '@/components/ProfileAvatarButton';
import { SearchBar } from '@/components/SearchBar';
import { CategoryId, homeCategories } from '@/data/monuments';
import { filterMonumentList, useMonuments } from '@/data/useMonuments';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useSearchDebounce } from '@/hooks/useSearchDebounce';
import { useTheme } from '@/theme/ThemeProvider';

export default function ExploreScreen() {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const router = useRouter();
  const params = useLocalSearchParams<{ state?: string | string[] }>();
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<CategoryId | null>(null);
  const [activeState, setActiveState] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    const stateParam = Array.isArray(params.state) ? params.state[0] : params.state;
    if (typeof stateParam === 'string' && stateParam.length > 0) {
      setActiveState(stateParam);
    }
  }, [params.state]);

  // React Query owns loading, caching and retry. We render loading/error/empty
  // states from its result so no manual fetch logic is needed here.
  const {
    data: monuments,
    isPending,
    isError,
    error,
    refetch,
    isRefetching,
  } = useMonuments();
  useRefreshOnFocus();

  const states = useMemo(
    () => Array.from(new Set((monuments ?? []).map((m) => m.state))).sort(),
    [monuments],
  );

  // The text input updates immediately; the list filter waits 300 ms so a
  // long list is not re-filtered on every keystroke.
  const debouncedSearch = useSearchDebounce(search);

  // One filtered list drives the chips, the state filter and the search box.
  const results = useMemo(
    () =>
      filterMonumentList(monuments ?? [], {
        categoryId: activeCategory ?? undefined,
        state: activeState,
        search: debouncedSearch,
      }),
    [monuments, activeCategory, activeState, debouncedSearch],
  );

  const hasFilters =
    activeCategory !== null ||
    activeState !== null ||
    debouncedSearch.trim().length > 0;

  const reset = () => {
    setActiveCategory(null);
    setActiveState(null);
    setSearch('');
  };

  if (isPending) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text
          style={[
            theme.typography.bodyMd,
            { color: theme.colors.onSurfaceVariant, textAlign: 'center' },
          ]}
        >
          {(error as Error)?.message ?? 'Failed to load heritage sites.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading heritage sites"
          onPress={() => refetch()}
          style={({ pressed }) => [
            styles.retryButton,
            pressed && { opacity: 0.85 },
          ]}
        >
          <Text
            style={[
              theme.typography.labelMdStrong,
              { color: theme.colors.onPrimary },
            ]}
          >
            Retry
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaView
        edges={['top']}
        style={{ backgroundColor: theme.colors.surface }}
      >
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  theme.typography.headlineSm,
                  { color: theme.colors.secondary },
                ]}
              >
                Explore Destinations
              </Text>
              <Text
                style={[
                  theme.typography.bodySm,
                  {
                    color: theme.colors.onSurfaceVariant,
                    marginTop: 2,
                  },
                ]}
              >
                Over 4,000 national monuments &amp; sacred sites
              </Text>
            </View>
            <ProfileAvatarButton size={36} />
          </View>

          <View style={styles.searchRow}>
            <View style={{ flex: 1 }}>
              <SearchBar
                value={search}
                onChangeText={setSearch}
                onClear={search.length > 0 ? () => setSearch('') : undefined}
                showMic={false}
                compact
                placeholder="Search by name, state, dynasty..."
                accessibilityLabel="Search destinations"
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open filters"
              accessibilityState={{ selected: filterOpen || activeState !== null }}
              onPress={() => setFilterOpen((open) => !open)}
              style={({ pressed }) => [
                styles.filterButton,
                activeState !== null && styles.filterButtonActive,
                pressed && { opacity: 0.9 },
              ]}
            >
              <MaterialIcons
                name="tune"
                size={20}
                color={theme.colors.onPrimary}
              />
              {activeState !== null ? <View style={styles.filterDot} /> : null}
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              gap: theme.spacing.sm,
              paddingTop: theme.spacing.xs,
              paddingRight: theme.spacing.page,
            }}
          >
            {homeCategories.map((category) => (
              <CategoryChip
                key={category.id}
                label={category.label}
                icon={category.icon}
                tone={category.tone}
                active={activeCategory === category.id}
                onPress={() =>
                  setActiveCategory((current) =>
                    current === category.id ? null : category.id,
                  )
                }
              />
            ))}
          </ScrollView>


        </View>
      </SafeAreaView>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: theme.spacing.page,
          paddingBottom: theme.spacing.section,
        }}
        ItemSeparatorComponent={() => (
          <View style={{ height: theme.spacing.lg }} />
        )}
        ListHeaderComponent={
          <View style={styles.resultsHeader}>
          <Text
            style={[
              theme.typography.bodySmMedium,
              { color: theme.colors.onSurfaceVariant },
            ]}
          >
            <Text
              style={[
                theme.typography.bodySmStrong,
                { color: theme.colors.secondary },
              ]}
            >
              {results.length} heritage places
            </Text>{' '}
            found
          </Text>
          {hasFilters ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
              onPress={reset}
              hitSlop={8}
            >
              <Text
                style={[
                  theme.typography.labelMdStrong,
                  { color: theme.colors.primary },
                ]}
              >
                Clear all
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Sort heritage places"
              hitSlop={8}
              style={({ pressed }) => [
                styles.sortControl,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text
                style={[
                  theme.typography.labelMdStrong,
                  { color: theme.colors.primary },
                ]}
              >
                Sort: Recommended
              </Text>
              <MaterialIcons
                name="swap-vert"
                size={14}
                color={theme.colors.primary}
              />
            </Pressable>
          )}
          </View>
        }
        ListEmptyComponent={<EmptyState onAction={reset} />}
        renderItem={({ item }) => (
          <ExploreCard
            monument={item}
            onPress={() =>
              router.push({
                pathname: '/monument/[id]',
                params: { id: item.id },
              })
            }
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
        // Keep the number of mounted cards small so off-screen cards (and
        // their images) are not mounted at all.
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews
        updateCellsBatchingPeriod={50}
      />

      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          onPress={() => setFilterOpen(false)}
        >
          <Pressable style={styles.filterSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text
                style={[
                  theme.typography.headlineSm,
                  { color: theme.colors.secondary, flex: 1 },
                ]}
              >
                Filters
              </Text>
              {activeState !== null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear filters"
                  onPress={() => setActiveState(null)}
                  hitSlop={8}
                >
                  <Text
                    style={[
                      theme.typography.labelMdStrong,
                      { color: theme.colors.primary },
                    ]}
                  >
                    Clear
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <Text
              style={[
                theme.typography.labelMdStrong,
                { color: theme.colors.onSurface, marginBottom: theme.spacing.sm },
              ]}
            >
              State
            </Text>
            <View style={styles.stateOptions}>
              {states.map((state) => {
                const selected = activeState === state;
                return (
                  <Pressable
                    key={state}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Filter by ${state}`}
                    onPress={() =>
                      setActiveState((current) =>
                        current === state ? null : state,
                      )
                    }
                    style={({ pressed }) => [
                      styles.stateChip,
                      selected && styles.stateChipActive,
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.labelSm,
                        {
                          color: selected
                            ? theme.colors.onSecondary
                            : theme.colors.onSurface,
                        },
                      ]}
                    >
                      {state}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Apply filters"
              onPress={() => setFilterOpen(false)}
              style={({ pressed }) => [
                styles.applyButton,
                pressed && { opacity: 0.92 },
              ]}
            >
              <Text
                style={[
                  theme.typography.labelMdStrong,
                  { color: theme.colors.onPrimary },
                ]}
              >
                Apply
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    header: {
      paddingHorizontal: theme.spacing.page,
      paddingTop: theme.spacing.md,
      paddingBottom: theme.spacing.md,
      gap: theme.spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: `${theme.colors.outlineVariant}4D`,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },

    filterButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.primary,
      ...theme.shadows.warmSoft,
    },
    filterButtonActive: {
      backgroundColor: theme.colors.secondary,
    },
    filterDot: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.goldSoft,
      borderWidth: 1.5,
      borderColor: theme.colors.surface,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: theme.colors.overlay,
      justifyContent: 'flex-end',
    },
    filterSheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radii.xl,
      borderTopRightRadius: theme.radii.xl,
      paddingHorizontal: theme.spacing.page,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xl,
    },
    sheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: theme.colors.outlineVariant,
      marginBottom: theme.spacing.md,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: theme.spacing.lg,
      gap: theme.spacing.md,
    },
    stateOptions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    applyButton: {
      marginTop: theme.spacing.xl,
      minHeight: 48,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.md,
      ...theme.shadows.warmSoft,
    },
    stateChip: {
      paddingHorizontal: theme.spacing.md,
      paddingVertical: 6,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.surfaceContainer,
      borderWidth: 1,
      borderColor: `${theme.colors.outlineVariant}80`,
    },
    stateChipActive: {
      backgroundColor: theme.colors.secondary,
      borderColor: theme.colors.secondary,
    },
    resultsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: theme.spacing.xs,
    },
    sortControl: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: theme.spacing.page,
      backgroundColor: theme.colors.background,
      gap: theme.spacing.md,
    },
    retryButton: {
      paddingHorizontal: theme.spacing.lg,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.primary,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
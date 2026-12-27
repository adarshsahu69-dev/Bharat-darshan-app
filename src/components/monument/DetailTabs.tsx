import { MaterialIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Monument, MonumentDetail } from '@/data/monuments';
import { useTheme } from '@/theme/ThemeProvider';

import { ReviewsPreview } from './ReviewsPreview';

type HighlightIcon = 'auto-awesome' | 'door-front' | 'theater-comedy';
const highlightIcons: HighlightIcon[] = [
  'auto-awesome',
  'door-front',
  'theater-comedy',
];

type Props = {
  monument: Monument;
  detail?: MonumentDetail;
};

export function DetailTabs({ monument, detail }: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const overview = monument.description ?? detail?.overview;
  const highlights = monument.highlights ?? detail?.highlights ?? [];
  const tabText: Record<string, string | undefined> = {
    'History & Lore': monument.history ?? detail?.history,
    'How to Reach': monument.howToReach ?? detail?.howToReach,
    'Nearby Places': monument.nearby ?? detail?.nearby,
  };
  // Only show tabs that have real content.
  const detailTabs = [
    'Overview',
    ...Object.keys(tabText).filter((tab) => Boolean(tabText[tab])),
  ];
  const [active, setActive] = useState('Overview');

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabRow}
      >
        {detailTabs.map((tab) => {
          const selected = active === tab;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={tab}
              onPress={() => setActive(tab)}
              style={[
                styles.tab,
                selected ? styles.tabActive : styles.tabInactive,
              ]}
            >
              <Text
                style={[
                  theme.typography.labelMd,
                  {
                    color: selected
                      ? theme.colors.primary
                      : theme.colors.onSurfaceVariant,
                  },
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {active === 'Overview' ? (
        <View style={styles.panel}>
          <Text
            style={[
              theme.typography.bodyMd,
              { color: theme.colors.onSurfaceVariant, lineHeight: 22 },
            ]}
          >
            {overview}
          </Text>

          {highlights.length > 0 ? (
            <Text
              style={[
                theme.typography.headlineSm,
                { color: theme.colors.secondary, marginTop: theme.spacing.lg },
              ]}
            >
              Key Highlights
            </Text>
          ) : null}
          <View style={styles.highlights}>
            {highlights.map((highlight) => (
              <View key={highlight.title} style={styles.highlight}>
                <MaterialIcons
                  name={
                    highlightIcons.includes(highlight.icon as HighlightIcon)
                      ? (highlight.icon as HighlightIcon)
                      : 'auto-awesome'
                  }
                  size={20}
                  color={theme.colors.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      theme.typography.bodySmStrong,
                      { color: theme.colors.onSurface },
                    ]}
                  >
                    {highlight.title}
                  </Text>
                  <Text
                    style={[
                      theme.typography.bodySm,
                      {
                        color: theme.colors.onSurfaceVariant,
                        marginTop: 2,
                        lineHeight: 18,
                      },
                    ]}
                  >
                    {highlight.description}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {detail ? (
            <View style={styles.audioBanner}>
              <View style={styles.audioLeft}>
                <View style={styles.audioIcon}>
                  <MaterialIcons
                    name="headphones"
                    size={22}
                    color={theme.colors.goldSoft}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      theme.typography.labelMd,
                      { color: theme.colors.onSecondary, fontWeight: '700' },
                    ]}
                  >
                    {detail.audioTour.title}
                  </Text>
                  <Text
                    style={[
                      theme.typography.bodySm,
                      {
                        color: `${theme.colors.onSecondary}CC`,
                        marginTop: 2,
                      },
                    ]}
                  >
                    {detail.audioTour.subtitle}
                  </Text>
                </View>
              </View>
              <View style={styles.listenButton}>
                <Text
                  style={[
                    theme.typography.labelSm,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  {detail.audioTour.price}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : active !== 'Overview' ? (
        <View style={styles.panel}>
          <Text
            style={[
              theme.typography.bodyMd,
              { color: theme.colors.onSurfaceVariant },
            ]}
          >
            {tabText[active]}
          </Text>
        </View>
      ) : null}

      <ReviewsPreview detail={detail} />
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    tabRow: {
      gap: theme.spacing.lg,
      marginTop: theme.spacing.xl,
      paddingBottom: 0,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outlineVariant,
    },
    tab: {
      paddingBottom: 10,
    },
    tabActive: {
      borderBottomWidth: 2,
      borderBottomColor: theme.colors.primary,
    },
    tabInactive: {
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    panel: {
      marginTop: theme.spacing.md,
    },
    highlights: {
      marginTop: theme.spacing.md,
      gap: theme.spacing.md,
    },
    highlight: {
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    audioBanner: {
      marginTop: theme.spacing.lg,
      backgroundColor: theme.colors.secondary,
      borderRadius: 12,
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.md,
    },
    audioLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    audioIcon: {
      width: theme.minTouchTarget,
      height: theme.minTouchTarget,
      borderRadius: theme.radii.card,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: `${theme.colors.onSecondary}1A`,
    },
    listenButton: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: theme.radii.chip,
      backgroundColor: theme.colors.primary,
    },
  });
}

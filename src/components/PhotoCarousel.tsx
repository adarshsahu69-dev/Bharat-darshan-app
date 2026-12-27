import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';

import { SafeImage } from '@/components/SafeImage';
import { useTheme } from '@/theme/ThemeProvider';

// Fixed default item height so image slots keep a stable size (no layout shift).
const DEFAULT_ITEM_HEIGHT = 200;

type Props = {
  photos: string[];
  accessibilityLabel: string;
  /** Height of the carousel. When omitted it fills its parent. */
  height?: number;
  containerStyle?: ViewStyle;
  /** Rendered over the image (e.g. gradient/badges). */
  overlay?: React.ReactNode;
  /** Bottom offset for dot indicators (to avoid overlapping overlays). */
  dotsBottom?: number;
  /** Called when the active photo changes. */
  onIndexChange?: (index: number) => void;
};

/**
 * Swipeable photo carousel. Uses FlatList with pagingEnabled (built-in RN).
 * Dot indicators are shown only when there are 2+ photos.
 */
export function PhotoCarousel({
  photos,
  accessibilityLabel,
  height,
  containerStyle,
  overlay,
  dotsBottom = 10,
  onIndexChange,
}: Props) {
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);

  const data = photos.length > 0 ? photos : [''];
  const showDots = data.length > 1;

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const w = e.nativeEvent.layoutMeasurement.width;
      if (w <= 0) return;
      const next = Math.round(e.nativeEvent.contentOffset.x / w);
      const clamped = Math.max(0, Math.min(next, data.length - 1));
      setIndex((prev) => {
        if (prev === clamped) return prev;
        onIndexChange?.(clamped);
        return clamped;
      });
    },
    [data.length, onIndexChange],
  );

  return (
    <View
      style={[styles.container, height ? { height } : styles.fill, containerStyle]}
      onLayout={(e) => {
        const w = Math.round(e.nativeEvent.layout.width);
        if (w > 0 && w !== width) setWidth(w);
      }}
    >
      {width > 0 ? (
        <FlatList
          data={data}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(uri, i) => `${i}-${uri}`}
          onScroll={onScroll}
          scrollEventThrottle={16}
          decelerationRate="fast"
          bounces={false}
          // Only the visible photo (and its immediate neighbours) is mounted,
          // so an off-screen card does not keep every photo alive.
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews
          renderItem={({ item }) => (
            <View style={{ width, height: height ?? DEFAULT_ITEM_HEIGHT }}>
              <SafeImage
                uri={item}
                style={StyleSheet.absoluteFill}
                containerStyle={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityLabel={accessibilityLabel}
              />
            </View>
          )}
          style={StyleSheet.absoluteFill}
        />
      ) : null}

      {overlay}

      {showDots ? (
        <View style={[styles.dots, { bottom: dotsBottom }]} pointerEvents="none">
          {data.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function makeStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    container: {
      width: '100%',
      overflow: 'hidden',
      backgroundColor: theme.colors.surfaceContainer,
    },
    fill: {
      flex: 1,
    },
    dots: {
      position: 'absolute',
      bottom: 10,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    dotActive: {
      width: 16,
      borderRadius: 3,
      backgroundColor: theme.colors.onImage,
    },
    dotInactive: {
      backgroundColor: 'rgba(255,255,255,0.55)',
    },
  });
}

import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown } from 'lucide-react-native';
import { useSurfaceColor } from 'platework/src/context/SurfaceColorContext';
import { SkinSurface } from 'platework/src/skin/SkinSurface';
import { usePressTravel } from 'platework/src/skin/usePressTravel';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance, ViewStyle } from 'react-native';
import { TouchableOpacity, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { addOpacityToHex } from '@/theme';
import { isPlated } from '@/utils/skin';

import { useTheme } from './useTheme';

export type ScrollCueVariant = 'full' | 'subtle';

export const SCROLL_CUE_FADE_MS = 200;

export function ScrollCueFadeIn({
  children,
  pointerEvents = 'box-none',
  style,
}: {
  children?: ReactNode;
  pointerEvents?: 'box-none' | 'none';
  style?: ViewStyle;
}) {
  const opacity = useSharedValue(0);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  useEffect(() => {
    opacity.set(withTiming(1, { duration: SCROLL_CUE_FADE_MS }));
  }, [opacity]);

  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, fadeStyle]}>
      {children}
    </Animated.View>
  );
}

const CUE_LOOK: Record<
  ScrollCueVariant,
  { fade: number; disc: number; icon: number; bottom: number; opacity: number }
> = {
  full: { fade: 80, disc: 44, icon: 22, bottom: 12, opacity: 0.6 },
  subtle: { fade: 32, disc: 24, icon: 16, bottom: 4, opacity: 0.5 },
};

export function useScrollFade(
  externalRef?: RefObject<ScrollViewInstance | null>,
  variant: ScrollCueVariant = 'full'
) {
  const { t } = useTranslation();
  const theme = useTheme();
  const look = CUE_LOOK[variant];
  const retroTone = isPlated(theme.skin) ? theme.skin.tones.yellow : undefined;
  const faceSize = look.disc - theme.skin.plateOffset.sm;
  const press = usePressTravel();
  const slop = (44 - look.disc) / 2;
  const surface = useSurfaceColor();
  const ownRef = useRef<ScrollViewInstance>(null);
  const scrollRef = externalRef ?? ownRef;
  const [isAtBottom, setIsAtBottom] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);
  const layoutHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const scrollOffsetYRef = useRef(0);
  const scrollTargetRef = useRef<number | object | null>(null);

  const updateScrollState = () => {
    const layoutHeight = layoutHeightRef.current;
    const contentHeight = contentHeightRef.current;
    setIsScrollable(contentHeight > layoutHeight + 8);
    setIsAtBottom(scrollOffsetYRef.current + layoutHeight >= contentHeight - 8);
  };

  const scrollProps = {
    ref: scrollRef,
    onLayout: ({ nativeEvent }: { nativeEvent: any }) => {
      // A new step or modal can mount a fresh scroller while this hook stays mounted.
      const target = nativeEvent.target;
      if (target != null && target !== scrollTargetRef.current) {
        if (scrollTargetRef.current !== null) {
          scrollOffsetYRef.current = 0;
        }

        scrollTargetRef.current = target;
      }

      layoutHeightRef.current = nativeEvent.layout.height;
      updateScrollState();
    },
    onContentSizeChange: (_w: number, h: number) => {
      contentHeightRef.current = h;
      updateScrollState();
    },
    onScroll: ({ nativeEvent }: { nativeEvent: any }) => {
      const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
      scrollOffsetYRef.current = contentOffset.y;
      layoutHeightRef.current = layoutMeasurement.height;
      contentHeightRef.current = contentSize.height;
      updateScrollState();
    },
    scrollEventThrottle: 16,
  };

  const FadeIndicator =
    isScrollable && !isAtBottom ? (
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: look.fade }}
      >
        <ScrollCueFadeIn style={{ flex: 1 }}>
          <LinearGradient
            colors={[addOpacityToHex(surface, 0), surface]}
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: look.fade,
              pointerEvents: 'none',
            }}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('common.a11y.scrollDown')}
            onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
            onPressIn={retroTone ? press.onPressIn : undefined}
            onPressOut={retroTone ? press.onPressOut : undefined}
            activeOpacity={retroTone ? 1 : undefined}
            hitSlop={{ top: slop, left: slop, right: slop, bottom: Math.min(slop, look.bottom) }}
            style={[
              {
                position: 'absolute',
                bottom: look.bottom,
                alignSelf: 'center',
                width: look.disc,
                height: look.disc,
              },
              !retroTone && {
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: look.disc / 2,
                backgroundColor: theme.colors.background.ink10,
                borderWidth: 1,
                borderColor: theme.colors.background.ink10,
                opacity: look.opacity,
              },
            ]}
          >
            {retroTone ? (
              <SkinSurface
                tone="yellow"
                plate="sm"
                radius={theme.borderRadius.tag}
                press={press.progress}
                faceStyle={{
                  width: faceSize,
                  height: faceSize,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ChevronDown size={look.icon} color={retroTone.ink} strokeWidth={2} />
              </SkinSurface>
            ) : (
              <ChevronDown size={look.icon} color={theme.colors.text.primary} strokeWidth={2} />
            )}
          </TouchableOpacity>
        </ScrollCueFadeIn>
      </View>
    ) : null;

  return { scrollProps, FadeIndicator, scrollRef };
}

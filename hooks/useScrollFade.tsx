import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown } from 'lucide-react-native';
import { type RefObject, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ScrollViewInstance } from 'react-native';
import { TouchableOpacity } from 'react-native';

import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { addOpacityToHex } from '@/theme';

import { useTheme } from './useTheme';

export type ScrollCueVariant = 'full' | 'subtle';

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
  const slop = (44 - look.disc) / 2;
  const surface = useSurfaceColor();
  const ownRef = useRef<ScrollViewInstance>(null);
  const scrollRef = externalRef ?? ownRef;
  const [isAtBottom, setIsAtBottom] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);
  const layoutHeightRef = useRef(0);
  const contentHeightRef = useRef(0);
  const scrollOffsetYRef = useRef(0);

  const updateScrollState = () => {
    const layoutHeight = layoutHeightRef.current;
    const contentHeight = contentHeightRef.current;
    setIsScrollable(contentHeight > layoutHeight + 8);
    setIsAtBottom(scrollOffsetYRef.current + layoutHeight >= contentHeight - 8);
  };

  const scrollProps = {
    ref: scrollRef,
    onLayout: ({ nativeEvent }: { nativeEvent: any }) => {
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
      <>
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
          hitSlop={{ top: slop, left: slop, right: slop, bottom: Math.min(slop, look.bottom) }}
          style={{
            position: 'absolute',
            bottom: look.bottom,
            alignSelf: 'center',
            alignItems: 'center',
            justifyContent: 'center',
            width: look.disc,
            height: look.disc,
            borderRadius: look.disc / 2,
            backgroundColor: theme.colors.background.ink10,
            borderWidth: 1,
            borderColor: theme.colors.background.ink10,
            opacity: look.opacity,
          }}
        >
          <ChevronDown size={look.icon} color={theme.colors.text.primary} strokeWidth={2} />
        </TouchableOpacity>
      </>
    ) : null;

  return { scrollProps, FadeIndicator, scrollRef };
}

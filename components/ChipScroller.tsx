import { LinearGradient } from 'expo-linear-gradient';
import { useSurfaceColor } from 'platework/src/context/SurfaceColorContext';
import { Children, isValidElement, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Platform,
  ScrollView as RNScrollView,
  type ScrollViewInstance,
  View,
  type ViewStyle,
} from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';

import { hidesContentToTheRight } from '@/components/workout/session/scrollOverflow';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';

const EDGE_FADE_WIDTH = 40;
const EDGE_FADE_STOPS = [
  { alpha: 0, location: 0 },
  { alpha: 0.35, location: 0.35 },
  { alpha: 0.75, location: 0.7 },
  { alpha: 1, location: 1 },
] as const;

// iOS: RNGH ScrollView fights SwipeToReturnWrapper's pan gesture; RN's native UIScrollView wins correctly.
const ScrollView = Platform.OS === 'ios' ? RNScrollView : GHScrollView;

type ChipScrollerProps = {
  children: ReactNode;
  accessibilityRole?: 'radiogroup';
  accessibilityLabel?: string;
  gap?: number;
  verticalPadding?: number;
  contentContainerStyle?: ViewStyle;
  testID?: string;
  fadeTestID?: string;
};

export function ChipScroller({
  children,
  accessibilityRole,
  accessibilityLabel,
  gap,
  verticalPadding,
  contentContainerStyle,
  testID,
  fadeTestID,
}: ChipScrollerProps) {
  const theme = useTheme();
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const [ends, setEnds] = useState<Record<string, number>>({});
  const scrollRef = useRef<ScrollViewInstance>(null);
  const offsetRef = useRef(0);

  const items = Children.toArray(children).filter((child) =>
    isValidElement<{ selected?: boolean }>(child)
  );
  const selectedKey = items.find((item) => item.props.selected)?.key;
  const selectedEnd = selectedKey ? (ends[selectedKey] ?? 0) : 0;

  useEffect(() => {
    const target = selectedEnd + EDGE_FADE_WIDTH - viewportWidth;
    if (selectedEnd > 0 && viewportWidth > 0 && target > offsetRef.current) {
      scrollRef.current?.scrollTo({ x: target, animated: false });
    }
  }, [selectedEnd, viewportWidth]);

  return (
    <View>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
        onContentSizeChange={(width) => setContentWidth(width)}
        onScroll={(event) => {
          offsetRef.current = event.nativeEvent.contentOffset.x;
          setOffsetX(offsetRef.current);
        }}
        scrollEventThrottle={32}
        contentContainerStyle={{
          gap: gap ?? theme.spacing.gap.sm,
          paddingVertical: verticalPadding,
          ...contentContainerStyle,
        }}
        className="flex-row"
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
      >
        {items.map((item) => (
          <View
            key={item.key}
            onLayout={({ nativeEvent: { layout } }) => {
              const end = layout.x + layout.width;
              setEnds((known) =>
                known[item.key!] === end ? known : { ...known, [item.key!]: end }
              );
            }}
          >
            {item}
          </View>
        ))}
      </ScrollView>
      {hidesContentToTheRight(viewportWidth, contentWidth, offsetX) ? (
        <LinearGradient
          testID={fadeTestID}
          pointerEvents="none"
          colors={[
            addOpacityToHex(surface, EDGE_FADE_STOPS[0].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[1].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[2].alpha),
            addOpacityToHex(surface, EDGE_FADE_STOPS[3].alpha),
          ]}
          locations={[
            EDGE_FADE_STOPS[0].location,
            EDGE_FADE_STOPS[1].location,
            EDGE_FADE_STOPS[2].location,
            EDGE_FADE_STOPS[3].location,
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: EDGE_FADE_WIDTH }}
        />
      ) : null}
    </View>
  );
}

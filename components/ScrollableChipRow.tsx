import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView as RNScrollView,
  type ScrollViewInstance,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { ScrollView as GHScrollView } from 'react-native-gesture-handler';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { hidesContentToTheRight } from '@/components/workout/session/scrollOverflow';
import { useSurfaceColor } from '@/context/SurfaceColorContext';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { useTheme } from '@/hooks/useTheme';
import { addOpacityToHex } from '@/theme';
import { selectionHaptic } from '@/utils/feedbackHaptics';
import { isPlated } from '@/utils/skin';

const EDGE_FADE_WIDTH = 40;

const EDGE_FADE_STOPS = [
  { alpha: 0, location: 0 },
  { alpha: 0.35, location: 0.35 },
  { alpha: 0.75, location: 0.7 },
  { alpha: 1, location: 1 },
] as const;

// iOS: RNGH ScrollView fights SwipeToReturnWrapper's pan gesture; RN's native UIScrollView is covered by Gesture.Native() and wins correctly.
const ScrollView = Platform.OS === 'ios' ? RNScrollView : GHScrollView;

type ChipRowOption<Id extends string> = {
  id: Id;
  label: string;
};

type ScrollableChipRowProps<Id extends string> = {
  tabs: ChipRowOption<Id>[];
  activeTab: Id;
  onTabChange: (tabId: Id) => void;
  containerClassName?: string;
  scrollViewContentContainerStyle?: ViewStyle;
  showContainer?: boolean;
  withCheckmark?: boolean;
  revealActiveTab?: boolean;
  inactiveTextColor?: string;
  inactiveBackgroundColor?: string;
  platedInactiveOutline?: boolean;
  role?: 'radio';
};

function radioProps(checked: boolean) {
  return {
    accessibilityRole: 'radio' as const,
    accessibilityState: { checked, selected: checked },
    'aria-checked': checked,
  };
}

export function ScrollableChipRow<Id extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  containerClassName,
  scrollViewContentContainerStyle,
  showContainer = true,
  withCheckmark = false,
  revealActiveTab = false,
  inactiveTextColor,
  inactiveBackgroundColor,
  platedInactiveOutline = false,
  role,
}: ScrollableChipRowProps<Id>) {
  const theme = useTheme();
  const surface = useSurfaceColor();
  const [viewportWidth, setViewportWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [offsetX, setOffsetX] = useState(0);
  const moreToTheRight = hidesContentToTheRight(viewportWidth, contentWidth, offsetX);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [activeTabEnd, setActiveTabEnd] = useState(0);

  useEffect(() => {
    const hidden = activeTabEnd + EDGE_FADE_WIDTH - viewportWidth;
    if (revealActiveTab && viewportWidth > 0 && hidden > 0) {
      scrollRef.current?.scrollTo({ x: hidden, animated: false });
    }
  }, [revealActiveTab, activeTabEnd, viewportWidth]);
  const scroller = (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}
      onContentSizeChange={(width) => setContentWidth(width)}
      onScroll={(event) => setOffsetX(event.nativeEvent.contentOffset.x)}
      scrollEventThrottle={32}
      contentContainerStyle={
        scrollViewContentContainerStyle || { paddingHorizontal: theme.spacing.padding.xl }
      }
      className="flex-row"
      accessibilityRole={role ? 'radiogroup' : undefined}
    >
      {tabs.map((tab, index) => {
        const isActive = activeTab === tab.id;
        const choiceProps = role ? radioProps(isActive) : undefined;
        const select = () => {
          if (role) {
            selectionHaptic();
          }

          onTabChange(tab.id);
        };

        if (isPlated(theme.skin)) {
          return (
            <PlatedChipRowOption
              key={tab.id}
              label={tab.label}
              isActive={isActive}
              withCheckmark={withCheckmark}
              inactiveTextColor={inactiveTextColor}
              inactiveOutline={platedInactiveOutline}
              marginRight={index < tabs.length - 1 ? theme.spacing.gap.sm : 0}
              choiceProps={choiceProps}
              onPress={select}
              onLayout={
                revealActiveTab && isActive
                  ? ({ nativeEvent: { layout } }) => setActiveTabEnd(layout.x + layout.width)
                  : undefined
              }
            />
          );
        }

        return (
          <Pressable
            key={tab.id}
            hitSlop={4}
            className={`min-h-9 flex-row items-center rounded-control border px-4 ${
              isActive ? 'border-transparent bg-accent-primary' : 'border-border-light bg-bg-tint'
            }`}
            style={{
              marginRight: index < tabs.length - 1 ? theme.spacing.gap.sm : 0,
              ...(isActive || !inactiveBackgroundColor
                ? undefined
                : { backgroundColor: inactiveBackgroundColor }),
            }}
            onPress={select}
            onLayout={
              revealActiveTab && isActive
                ? ({ nativeEvent: { layout } }) => setActiveTabEnd(layout.x + layout.width)
                : undefined
            }
            {...choiceProps}
            {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
          >
            <Text
              className="text-sm font-medium"
              style={{
                color: isActive
                  ? theme.colors.text.onAccent
                  : (inactiveTextColor ?? theme.colors.text.secondary),
              }}
            >
              {tab.label}
            </Text>
            {isActive && withCheckmark ? (
              <Check
                size={theme.iconSize.sm}
                color={theme.colors.text.onAccent}
                style={{ marginLeft: theme.spacing.margin['1half'] }}
              />
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
  const content = (
    <View>
      {scroller}
      {moreToTheRight ? (
        <LinearGradient
          pointerEvents="none"
          // The surface's own color at zero alpha, never `'transparent'` (which is transparent
          // BLACK): Android interpolates the channels straight, so that ramp passes through a
          // dark tint that shows as a band on any surface lighter than black.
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

  if (!showContainer) {
    return content;
  }

  return <View className={containerClassName || 'mb-4'}>{content}</View>;
}

type PlatedChipRowOptionProps = {
  label: string;
  isActive: boolean;
  withCheckmark: boolean;
  inactiveTextColor?: string;
  inactiveOutline: boolean;
  marginRight: number;
  choiceProps?: ReturnType<typeof radioProps>;
  onPress: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

function PlatedChipRowOption({
  label,
  isActive,
  withCheckmark,
  inactiveTextColor,
  inactiveOutline,
  marginRight,
  choiceProps,
  onPress,
  onLayout,
}: PlatedChipRowOptionProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const press = usePressTravel();
  const plateOffset = theme.skin.plateOffset.sm;
  const ink = skin.tones.primary.ink;

  if (!isActive) {
    if (inactiveOutline) {
      return (
        <Pressable
          hitSlop={4}
          style={{ marginRight, paddingRight: plateOffset, paddingBottom: plateOffset }}
          onPress={onPress}
          onLayout={onLayout}
          {...choiceProps}
          {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
        >
          <SkinSurface
            tone="dark"
            plate="none"
            tier="rect"
            radius={theme.borderRadius.control}
            testID={`chip-row-${label}-surface`}
            faceClassName="min-h-9 flex-row items-center px-4"
          >
            <Text
              className="text-sm font-medium"
              style={{ color: inactiveTextColor ?? skin.tones.dark.ink }}
            >
              {label}
            </Text>
          </SkinSurface>
        </Pressable>
      );
    }

    return (
      <Pressable
        hitSlop={4}
        className="min-h-9 flex-row items-center px-4"
        style={{ marginRight, paddingRight: plateOffset + 16, paddingBottom: plateOffset }}
        onPress={onPress}
        onLayout={onLayout}
        {...choiceProps}
        {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
      >
        <Text
          className="text-sm font-medium"
          style={{ color: inactiveTextColor ?? theme.colors.text.secondary }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      hitSlop={4}
      style={{ marginRight }}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onLayout={onLayout}
      {...choiceProps}
      {...(Platform.OS === 'android' && { unstable_pressDelay: 130 })}
    >
      <SkinSurface
        tone="primary"
        plate="sm"
        tier="rect"
        radius={theme.borderRadius.control}
        press={press.progress}
        testID={`chip-row-${label}-surface`}
        faceClassName="min-h-9 flex-row items-center px-4"
      >
        <Text className="text-sm font-medium" style={{ color: ink }}>
          {label}
        </Text>
        {withCheckmark ? (
          <Check
            size={theme.iconSize.sm}
            color={ink}
            style={{ marginLeft: theme.spacing.margin['1half'] }}
          />
        ) : null}
      </SkinSurface>
    </Pressable>
  );
}

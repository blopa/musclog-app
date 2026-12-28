import { useEffect } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type ProgressBarSize = 'sm' | 'md';

type ProgressBarProps = {
  percent: number;
  size?: ProgressBarSize;
  className?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  animate?: boolean;
  fillColor?: string;
};

function AnimatedFill({ percent, style }: { percent: number; style: ViewStyle }) {
  const width = useSharedValue(percent);
  useEffect(() => {
    width.set(withTiming(percent, { duration: 180, reduceMotion: ReduceMotion.System }));
  }, [percent, width]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${width.get()}%` as const }));

  return <Animated.View style={[{ height: '100%' }, style, fillStyle]} />;
}

export function ProgressBar({
  percent,
  size = 'md',
  className = '',
  style,
  testID,
  animate = false,
  fillColor,
}: ProgressBarProps) {
  const theme = useTheme();
  const { skin } = theme;
  const clamped = Math.min(100, Math.max(0, percent));

  if (isPlated(skin)) {
    const fill = fillColor ?? skin.tones.primary.fill;
    const height = size === 'sm' ? 10 : 16;
    const borderRadius = size === 'sm' ? 2 : theme.borderRadius.tag;

    return (
      <View
        testID={testID}
        className={`w-full overflow-hidden ${className}`}
        style={[
          {
            height,
            borderRadius,
            backgroundColor: theme.colors.background.tint,
            borderWidth: skin.outline.regular,
            borderColor: skin.tones.dark.outline,
          },
          style,
        ]}
      >
        {animate ? (
          <AnimatedFill percent={clamped} style={{ backgroundColor: fill }} />
        ) : (
          <View
            className="h-full"
            style={{
              width: `${clamped}%`,
              backgroundColor: fill,
              borderRightWidth: clamped > 0 && clamped < 100 ? skin.outline.regular : 0,
              borderRightColor: skin.tones.dark.outline,
            }}
          />
        )}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      className={`${size === 'sm' ? 'h-1.5' : 'h-2'} w-full overflow-hidden rounded-full bg-bg-tint ${className}`}
      style={style}
    >
      {animate ? (
        <AnimatedFill
          percent={clamped}
          style={{ backgroundColor: fillColor ?? theme.colors.accent.primary }}
        />
      ) : (
        <View
          className="h-full bg-accent-primary"
          style={{ width: `${clamped}%`, backgroundColor: fillColor }}
        />
      )}
    </View>
  );
}

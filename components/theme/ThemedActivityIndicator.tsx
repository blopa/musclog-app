import { useEffect } from 'react';
import { ActivityIndicator, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type IndicatorProps = {
  color: string;
  size?: 'small' | 'large' | number;
  style?: StyleProp<ViewStyle>;
};

const LOOP_MS = 18000;
const TURN = 2 * Math.PI;

// The butterfly curve used by BoldKit. Six turns trace the complete set of wings.
// Centre its asymmetric horizontal extent in a 100-unit square.
function butterflyPoint(t: number) {
  'worklet';
  const radius = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.sin(t / 12) ** 5;
  return { x: 13.5 * (radius * Math.cos(t) - 0.66), y: 13.5 * radius * Math.sin(t) };
}

function Butterfly({
  color,
  diameter,
  style,
  outline,
}: {
  color: string;
  diameter: number;
  style?: StyleProp<ViewStyle>;
  outline: string;
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const marker = Math.max(5, diameter * 0.15);
  const position = useAnimatedStyle(() => {
    const t = progress.get() * 6 * TURN;
    const { x, y } = butterflyPoint(t);
    const next = butterflyPoint(t + 0.001);
    return {
      transform: [
        { translateX: (x * diameter) / 100 },
        { translateY: (y * diameter) / 100 },
        { rotate: `${Math.atan2(next.y - y, next.x - x)}rad` },
      ],
    };
  });

  useEffect(() => {
    if (reducedMotion) {
      return;
    }

    progress.set(withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1));
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      style={[
        { width: diameter, height: diameter, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}
    >
      <Animated.View
        style={[
          {
            width: marker,
            height: marker,
            backgroundColor: color,
            borderColor: outline,
            borderWidth: 1,
          },
          position,
        ]}
      />
    </View>
  );
}

export function ThemedActivityIndicator(props: IndicatorProps) {
  const theme = useTheme();
  if (!isPlated(theme.skin)) {
    return <ActivityIndicator {...props} />;
  }

  const { size, color, style } = props;
  const preset = size === 'large' ? theme.size['3xl'] : theme.size.lg;
  const diameter = typeof size === 'number' ? size : preset;
  return (
    <Butterfly color={color} diameter={diameter} style={style} outline={theme.skin.outlineColor} />
  );
}

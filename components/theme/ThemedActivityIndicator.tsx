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
import Svg, { Path } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

type IndicatorProps = {
  color: string;
  size?: 'small' | 'large' | number;
  style?: StyleProp<ViewStyle>;
};

const LOOP_MS = 12000;
const TURN = 2 * Math.PI;
const SEGMENTS = 480;

// The butterfly curve used by BoldKit. Six turns trace the complete set of wings.
// Centre its asymmetric horizontal extent in a 100-unit square.
function butterflyPoint(t: number) {
  'worklet';
  const radius = Math.exp(Math.cos(t)) - 2 * Math.cos(4 * t) - Math.sin(t / 12) ** 5;
  return { x: 13.5 * (radius * Math.cos(t) - 0.66), y: 13.5 * radius * Math.sin(t) };
}

function buildTrack() {
  const points = Array.from({ length: SEGMENTS }, (_, i) => {
    const { x, y } = butterflyPoint((i / SEGMENTS) * 6 * TURN);
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  });
  return `M${points.join('L')}Z`;
}

const TRACK = buildTrack();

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
  const pulse = useAnimatedStyle(() => ({
    transform: [{ scale: 0.94 + 0.06 * Math.sin(progress.get() * 2 * TURN) }],
  }));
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
      style={[{ width: diameter, height: diameter }, style]}
    >
      <Animated.View style={[{ alignItems: 'center', justifyContent: 'center' }, pulse]}>
        <Svg {...DECORATIVE_SVG_PROPS} width={diameter} height={diameter} viewBox="-50 -50 100 100">
          <Path
            d={TRACK}
            fill="none"
            stroke={color}
            strokeOpacity={0.45}
            strokeWidth={diameter < 32 ? 3 : 2}
            strokeLinejoin="round"
          />
        </Svg>
        <Animated.View
          style={[
            {
              position: 'absolute',
              width: marker,
              height: marker,
              backgroundColor: color,
              borderColor: outline,
              borderWidth: 1,
            },
            position,
          ]}
        />
      </Animated.View>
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

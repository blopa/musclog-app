import { useEffect } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const ENTER_DURATION_MS = 250;
const ENTER_OFFSET = 10;

type AnimatedContentProps = {
  children: React.ReactNode;
  style?: ViewStyle;
};

export function AnimatedContent({ children, style }: AnimatedContentProps) {
  const progress = useSharedValue(0);
  const enterStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * ENTER_OFFSET }],
  }));

  useEffect(() => {
    progress.set(withTiming(1, { duration: ENTER_DURATION_MS }));
  }, [progress]);

  return <Animated.View style={[enterStyle, style]}>{children}</Animated.View>;
}

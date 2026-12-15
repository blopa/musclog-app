import { type ReactNode, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useKeyedState } from '@/hooks/useKeyedState';

export const SKELETON_CROSSFADE_MS = 220;

type SkeletonCrossfadeProps = {
  isLoading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
};

export function SkeletonCrossfade({ isLoading, skeleton, children }: SkeletonCrossfadeProps) {
  const [handingOff, setHandingOff] = useKeyedState<boolean>(
    (previous) => previous !== undefined && previous.deps[0] === true && !isLoading,
    [isLoading]
  );
  const progress = useSharedValue(0);
  const contentStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const skeletonStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));

  useEffect(() => {
    if (isLoading) {
      progress.set(0);
      return;
    }

    if (!handingOff) {
      return;
    }

    progress.set(withTiming(1, { duration: SKELETON_CROSSFADE_MS }));
    const timer = setTimeout(() => setHandingOff(false), SKELETON_CROSSFADE_MS);

    return () => clearTimeout(timer);
  }, [isLoading, handingOff, progress, setHandingOff]);

  return (
    <View>
      {isLoading ? null : (
        <Animated.View style={handingOff ? contentStyle : undefined}>{children}</Animated.View>
      )}

      {isLoading || handingOff ? (
        <Animated.View
          pointerEvents={handingOff ? 'none' : undefined}
          style={handingOff ? [styles.overlay, skeletonStyle] : undefined}
        >
          {skeleton}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0 },
});

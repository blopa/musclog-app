import { Canvas, Image, makeImageFromView, type SkImage } from '@shopify/react-native-skia';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import {
  findNodeHandle,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewInstance,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { registerThemeTransitionHost, THEME_TRANSITION_FADE_MS } from '@/utils/themeTransition';

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

const HostDepthContext = createContext(0);

export function ThemeTransitionHost({ children }: { children: ReactNode }) {
  const depth = useContext(HostDepthContext);
  const contentRef = useRef<ViewInstance>(null);
  const [snapshot, setSnapshot] = useState<SkImage | null>(null);
  const opacity = useSharedValue(0);
  const { width, height } = useWindowDimensions();

  const release = () => {
    setSnapshot(null);
  };

  useEffect(
    () =>
      registerThemeTransitionHost({
        depth,
        capture: async () => {
          const handle = findNodeHandle(contentRef.current);
          if (handle === null || handle === undefined) {
            return;
          }

          const image = await makeImageFromView({ current: handle });
          if (!image) {
            return;
          }

          opacity.value = 1;
          setSnapshot(image);
          await nextFrame();
          await nextFrame();
        },
        reveal: () => {
          opacity.value = withTiming(
            0,
            { duration: THEME_TRANSITION_FADE_MS, easing: Easing.out(Easing.quad) },
            (finished) => {
              if (finished) {
                scheduleOnRN(release);
              }
            }
          );
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opacity is a stable shared value and release only sets state
    [depth]
  );

  const overlayStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <View style={styles.fill}>
      <View ref={contentRef} collapsable={false} style={styles.fill}>
        <HostDepthContext.Provider value={depth + 1}>{children}</HostDepthContext.Provider>
      </View>
      {snapshot ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, overlayStyle]}>
          <Canvas style={styles.fill}>
            <Image image={snapshot} x={0} y={0} width={width} height={height} fit="fill" />
          </Canvas>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});

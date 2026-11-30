import type { ComponentType, ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { type SharedValue, useAnimatedProps } from 'react-native-reanimated';
import type { GProps, SvgProps } from 'react-native-svg';
import { G } from 'react-native-svg';

import type { LoggyColors } from '@/components/loggy/useLoggyColors';
import {
  type LoggyAnimation,
  type LoggyLayerAnimation,
  loggyMatrixToTransform,
  sampleLoggyLayer,
} from '@/utils/loggyAnimation';

export type LoggyClock = SharedValue<number>;

export type LoggyAnimatedArtProps = SvgProps & { clock?: LoggyClock; colors: LoggyColors };

export type LoggyAnimatedPose = {
  Art: ComponentType<LoggyAnimatedArtProps>;
  animation: LoggyAnimation;
  size: readonly [width: number, height: number];
};

const AnimatedG = Animated.createAnimatedComponent(G);

const IS_WEB = Platform.OS === 'web';

type LoggyLayerProps = {
  clock?: LoggyClock;
  layer: LoggyLayerAnimation;
  children: ReactNode;
};

export function LoggyLayer({ clock, layer, children }: LoggyLayerProps) {
  if (!clock) {
    return <G>{children}</G>;
  }

  return (
    <MovingLayer clock={clock} layer={layer}>
      {children}
    </MovingLayer>
  );
}

function MovingLayer({ clock, layer, children }: LoggyLayerProps & { clock: LoggyClock }) {
  const animatedProps = useAnimatedProps(() => {
    'worklet';
    const pose = sampleLoggyLayer(layer, clock.value);
    const transform = IS_WEB
      ? { transform: loggyMatrixToTransform(pose.matrix) }
      : { matrix: pose.matrix };

    const props = layer.animatesOpacity ? { ...transform, opacity: pose.opacity } : transform;

    // `matrix` is a real prop of the native group but is missing from react-native-svg's types.
    return props as unknown as Partial<GProps>;
  });

  return <AnimatedG animatedProps={animatedProps}>{children}</AnimatedG>;
}

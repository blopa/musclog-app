import { useMemo } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';
import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import type { LoggyClock } from '@/components/loggy/LoggyLayer';
import { useLoggyClock } from '@/components/loggy/useLoggyClock';
import {
  type LoggyAppearance,
  type LoggyColors,
  useLoggyColors,
} from '@/components/loggy/useLoggyColors';
import { useSettings } from '@/hooks/useSettings';

export type LoggyPoseName = keyof typeof LOGGY_POSES;

export const LOGGY_FAILURE_POSE: LoggyPoseName = 'shrug';

type LoggyPoseProps = {
  animated?: boolean;
  visible?: boolean;
  appearance?: LoggyAppearance;
  pose: LoggyPoseName;
  height: number;
  clock?: LoggyClock;
};

function AnimatedLoggy({
  colors,
  pose,
  height,
  width,
}: {
  colors: LoggyColors;
  pose: LoggyPoseName;
  height: number;
  width: number;
}) {
  const { Art, animation } = LOGGY_POSES[pose];
  const clock = useLoggyClock(animation.loopMs);

  return useMemo(
    () => (
      <Art {...DECORATIVE_SVG_PROPS} clock={clock} colors={colors} height={height} width={width} />
    ),
    [Art, clock, colors, height, width]
  );
}

export function useLoggyVisible(): boolean {
  return useSettings().showLoggy;
}

export function LoggyPose({ pose, height, animated, visible, appearance, clock }: LoggyPoseProps) {
  const reduceMotion = useReducedMotion();
  const { animatedLoggy, showLoggy } = useSettings();
  const colors = useLoggyColors(appearance);
  const shouldAnimate = animated ?? animatedLoggy;
  const { Art, size } = LOGGY_POSES[pose];
  const width = (height * size[0]) / size[1];

  if (!(visible ?? showLoggy)) {
    return null;
  }

  if (shouldAnimate && !reduceMotion) {
    if (clock) {
      return (
        <Art
          {...DECORATIVE_SVG_PROPS}
          clock={clock}
          colors={colors}
          height={height}
          width={width}
        />
      );
    }

    return <AnimatedLoggy colors={colors} pose={pose} height={height} width={width} />;
  }

  return <Art {...DECORATIVE_SVG_PROPS} colors={colors} height={height} width={width} />;
}

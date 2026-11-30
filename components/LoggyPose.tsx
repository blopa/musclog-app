import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { SvgProps } from 'react-native-svg';

import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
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
};

/**
 * On web react-native-svg forwards unknown props straight to the DOM `<svg>`, so the native
 * accessibility props trigger React's "non-boolean attribute" and "does not recognize the prop"
 * warnings there; `aria-hidden` is the web equivalent.
 */
const HIDDEN_FROM_ASSISTIVE_TECH: SvgProps =
  Platform.OS === 'web'
    ? { 'aria-hidden': true }
    : {
        accessible: false,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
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

  return (
    <Art
      {...HIDDEN_FROM_ASSISTIVE_TECH}
      clock={clock}
      colors={colors}
      height={height}
      width={width}
    />
  );
}

export function useLoggyVisible(): boolean {
  return useSettings().showLoggy;
}

export function LoggyPose({ pose, height, animated, visible, appearance }: LoggyPoseProps) {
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
    return <AnimatedLoggy colors={colors} pose={pose} height={height} width={width} />;
  }

  return <Art {...HIDDEN_FROM_ASSISTIVE_TECH} colors={colors} height={height} width={width} />;
}

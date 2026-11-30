import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { LoggyClock } from '@/components/loggy/LoggyLayer';

export function useLoggyClock(loopMs: number): LoggyClock {
  const clock = useSharedValue(0);

  useEffect(() => {
    clock.value = 0;
    clock.value = withRepeat(withTiming(loopMs, { duration: loopMs, easing: Easing.linear }), -1);

    return () => cancelAnimation(clock);
  }, [clock, loopMs]);

  return clock;
}

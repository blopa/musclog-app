import { use, useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { LoggyClock } from '@/components/loggy/LoggyLayer';
import { ScreenFocusContext } from '@/components/navigation/ScreenFocusContext';

export function useLoggyClock(loopMs: number): LoggyClock {
  const clock = useSharedValue(0);
  const showing = use(ScreenFocusContext);

  useEffect(() => {
    if (!showing) {
      return;
    }

    clock.value = 0;
    clock.value = withRepeat(withTiming(loopMs, { duration: loopMs, easing: Easing.linear }), -1);

    return () => cancelAnimation(clock);
  }, [clock, loopMs, showing]);

  return clock;
}

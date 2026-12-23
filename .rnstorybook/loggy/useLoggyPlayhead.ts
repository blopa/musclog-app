import { useEffect } from 'react';
import {
  cancelAnimation,
  Easing,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { LoggyClock } from '@/components/loggy/LoggyLayer';

type Playhead = {
  playing: boolean;
  speed: number;
  progress: number;
};

export function useLoggyPlayhead(
  loopMs: number,
  { playing, speed, progress }: Playhead
): LoggyClock {
  const clock = useSharedValue(0);
  const scrubbed = playing ? 0 : progress;

  useEffect(() => {
    cancelAnimation(clock);

    if (!playing) {
      clock.value = scrubbed * loopMs;

      return;
    }

    const elapsed = clock.value % loopMs;
    const lap = withTiming(loopMs, { duration: loopMs / speed, easing: Easing.linear });

    clock.value = elapsed;
    clock.value = withSequence(
      withTiming(loopMs, {
        duration: ((loopMs - elapsed) / loopMs) * (loopMs / speed),
        easing: Easing.linear,
      }),
      withRepeat(withSequence(withTiming(0, { duration: 0 }), lap), -1)
    );

    return () => cancelAnimation(clock);
  }, [clock, loopMs, playing, scrubbed, speed]);

  return clock;
}

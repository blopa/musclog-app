import { useCallback, useMemo } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';

const PRESS_IN_MS = 60;
const PRESS_OUT_MS = 140;

export function usePressTravel() {
  const progress = useSharedValue(0);

  const onPressIn = useCallback(() => {
    progress.set(withTiming(1, { duration: PRESS_IN_MS }));
  }, [progress]);

  const onPressOut = useCallback(() => {
    progress.set(withTiming(0, { duration: PRESS_OUT_MS }));
  }, [progress]);

  return useMemo(() => ({ progress, onPressIn, onPressOut }), [progress, onPressIn, onPressOut]);
}

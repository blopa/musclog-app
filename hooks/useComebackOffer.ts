import { differenceInCalendarDays } from 'date-fns';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { useComebackState } from '@/hooks/useComebackState';
import { useSettings } from '@/hooks/useSettings';
import { detectLapse, type LapseResult, shouldOfferComeback } from '@/utils/comeback/lapse';
import { keepIfEqual } from '@/utils/keepIfEqual';

export type UseComebackOfferResult = {
  lapse: LapseResult | null;
  shouldOffer: boolean;
  daysSinceActivity: number | null;
  refresh: () => Promise<void>;
};

export function useComebackOffer(): UseComebackOfferResult {
  const { state, today } = useComebackState();
  const { trackingFocus } = useSettings();
  const [lapse, setLapse] = useState<LapseResult | null>(null);

  const refresh = useCallback(async () => {
    try {
      const last = await ActivityRepository.lastActivity();
      const next = detectLapse(
        {
          ...last,
          everWorkout: last.lastWorkoutAt !== null,
          everFood: last.lastFoodAt !== null,
          now: Date.now(),
        },
        trackingFocus
      );
      setLapse((previous) => keepIfEqual(previous, next));
    } catch (error) {
      console.error('Error reading latest activity:', error);
    }
  }, [today, trackingFocus]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return useMemo(() => {
    const lastActivityAt = lapse?.lastActivityAt ?? null;

    return {
      lapse,
      shouldOffer: lapse !== null && shouldOfferComeback(state, lapse, today),
      daysSinceActivity:
        lastActivityAt === null
          ? null
          : Math.max(0, differenceInCalendarDays(today, lastActivityAt)),
      refresh,
    };
  }, [lapse, state, today, refresh]);
}

import { differenceInCalendarDays } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';

import { ActivityRepository } from '@/database/repositories/ActivityRepository';
import { useComebackState } from '@/hooks/useComebackState';
import { useSettings } from '@/hooks/useSettings';
import { useTableQuery } from '@/hooks/useTableQuery';
import { detectLapse, type LapseResult, shouldOfferComeback } from '@/utils/comeback/lapse';

const ACTIVITY_TABLES = ['workout_logs', 'nutrition_logs', 'user_metrics', 'fasted_days'] as const;

export type UseComebackOfferResult = {
  lapse: LapseResult | null;
  shouldOffer: boolean;
  daysSinceActivity: number | null;
  refresh: () => Promise<void>;
};

export function useComebackOffer(): UseComebackOfferResult {
  const { state, today } = useComebackState();
  const { trackingFocus } = useSettings();
  const [refreshTick, setRefreshTick] = useState(0);

  const { data: lapse } = useTableQuery<LapseResult | null>({
    tables: ACTIVITY_TABLES,
    load: async () => {
      const last = await ActivityRepository.lastActivity();
      return detectLapse(
        {
          ...last,
          everWorkout: last.lastWorkoutAt !== null,
          everFood: last.lastFoodAt !== null,
          now: Date.now(),
        },
        trackingFocus
      );
    },
    empty: null,
    scope: 'useComebackOffer.load',
    key: `${today}:${trackingFocus}:${refreshTick}`,
  });

  const refresh = useCallback(async () => {
    setRefreshTick((tick) => tick + 1);
  }, []);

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

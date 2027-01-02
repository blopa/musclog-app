import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useFoodDay } from '@/hooks/useFoodDay';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useSettings } from '@/hooks/useSettings';
import { useUser } from '@/hooks/useUser';
import { type UserMetrics, useUserMetrics } from '@/hooks/useUserMetrics';
import {
  loadWeightOutlook,
  NO_WEIGHT_OUTLOOK,
  type WeightOutlook,
  type WeightOutlookRequest,
} from '@/services/weightOutlook';
import { inBackground } from '@/utils/inBackground';
import { displayToCm } from '@/utils/unitConversion';

export type UseWeightOutlookOptions = {
  showForecast?: boolean;
};

type OutlookQueryKey = {
  request: WeightOutlookRequest;
  metrics: UserMetrics | null;
  foodDayKey: string;
};

const runWeightOutlook = ({ request }: OutlookQueryKey) => loadWeightOutlook(request);

export function useWeightOutlook({
  showForecast = false,
}: UseWeightOutlookOptions = {}): WeightOutlook {
  const { tdee, isLoading: tdeeLoading } = useEmpiricalTDEE();
  const { user, isLoading: userLoading } = useUser();
  const { metrics, isLoading: metricsLoading } = useUserMetrics();
  const { showWeightPrediction, units } = useSettings();
  const { key: foodDayKey } = useFoodDay();
  const userGoal = user?.weightGoal ?? 'maintain';
  const includeForecast = Boolean(showForecast && showWeightPrediction);
  const heightCm =
    includeForecast && metrics?.height != null ? displayToCm(metrics.height, units) : null;
  const ready = !userLoading && !metricsLoading && !tdeeLoading;

  const queryKey = useMemo<OutlookQueryKey | null>(
    () =>
      ready
        ? {
            request: {
              maintenanceKcal: tdee,
              userGoal,
              includeForecast,
              heightCm,
            },
            metrics,
            foodDayKey,
          }
        : null,
    [ready, tdee, userGoal, includeForecast, heightCm, metrics, foodDayKey]
  );

  const { value, previous, isLoading, reload } = useKeyedAsync(
    queryKey,
    runWeightOutlook,
    NO_WEIGHT_OUTLOOK,
    { scope: 'useWeightOutlook' }
  );

  const hasFocusedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedRef.current) {
        hasFocusedRef.current = true;
        return;
      }

      inBackground(reload(), 'useWeightOutlook.reload');
    }, [reload])
  );

  return isLoading ? previous : value;
}

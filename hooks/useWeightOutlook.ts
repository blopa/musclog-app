import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { useEmpiricalTDEE } from '@/hooks/useEmpiricalTDEE';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useSettings } from '@/hooks/useSettings';
import { useUser } from '@/hooks/useUser';
import { useUserMetrics } from '@/hooks/useUserMetrics';
import {
  loadWeightOutlook,
  NO_WEIGHT_OUTLOOK,
  type WeightOutlook,
  type WeightOutlookRequest,
} from '@/services/weightOutlook';
import { inBackground } from '@/utils/inBackground';

export function useWeightOutlook(): WeightOutlook {
  const { tdee } = useEmpiricalTDEE();
  const { user } = useUser();
  const { metrics } = useUserMetrics();
  const { showWeightPrediction } = useSettings();
  const today = useLocalToday();
  const userGoal = user?.weightGoal ?? 'maintain';

  const request = useMemo<WeightOutlookRequest & { metrics: unknown; today: unknown }>(
    () => ({
      maintenanceKcal: tdee,
      userGoal,
      includeForecast: showWeightPrediction,
      metrics,
      today,
    }),
    [tdee, userGoal, showWeightPrediction, metrics, today]
  );
  const { value, reload } = useKeyedAsync(request, loadWeightOutlook, NO_WEIGHT_OUTLOOK, {
    scope: 'useWeightOutlook',
  });

  useFocusEffect(
    useCallback(() => {
      inBackground(reload(), 'useWeightOutlook.reload');
    }, [reload])
  );

  return value;
}

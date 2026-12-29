import { useIsFocused } from 'expo-router';
import { useMemo } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import {
  type TrainingBalanceData,
  TrainingBalanceService,
} from '@/database/services/TrainingBalanceService';
import { useComebackState } from '@/hooks/useComebackState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTableQuery } from '@/hooks/useTableQuery';
import { comebackEffect } from '@/utils/trainingBalance/comebackWindow';
import { scoreTrainingBalance } from '@/utils/trainingBalance/scoreTrainingBalance';
import type { TrainingBalanceGroup, TrainingBalanceSummary } from '@/utils/trainingBalance/types';

const TRAINING_BALANCE_TABLES = [
  'workout_logs',
  'workout_log_sets',
  'weekly_reviews',
  'nutrition_goals',
  'users',
] as const;

const RELOAD_DEBOUNCE_MS = 300;

async function readData(): Promise<TrainingBalanceData | null> {
  return TrainingBalanceService.fetchData();
}

export interface UseTrainingBalanceResult {
  summary: TrainingBalanceSummary | null;
  excludedGroups: readonly TrainingBalanceGroup[];
  isLoading: boolean;
}

export function useTrainingBalance({
  enabled = true,
}: { enabled?: boolean } = {}): UseTrainingBalanceResult {
  const isFocused = useIsFocused();
  const today = useLocalToday();
  const { state: comeback, isLoading: comebackLoading } = useComebackState();
  const { value: excludedGroups, isLoading: groupsLoading } = useObservedSetting(
    SETTINGS.trainingBalanceExcludedGroups,
    'useTrainingBalance.excludedGroups'
  );
  const { data, isLoading: dataLoading } = useTableQuery<TrainingBalanceData | null>({
    tables: TRAINING_BALANCE_TABLES,
    load: readData,
    empty: null,
    key: String(today),
    scope: 'useTrainingBalance',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
    holdReloads: !isFocused,
  });
  const isLoading = enabled && (dataLoading || comebackLoading || groupsLoading);

  const summary = useMemo(() => {
    if (!enabled || isLoading || !data) {
      return null;
    }

    const { easingBackIn, window } = comebackEffect(comeback, data.now);

    return scoreTrainingBalance({
      sets: data.sets,
      cardio: data.cardio,
      excludedWindows: window ? [...data.lighterWindows, window] : data.lighterWindows,
      easingBackIn,
      excludedGroups,
      experience: data.experience,
      cutWindows: data.cutWindows,
      now: data.now,
    });
  }, [enabled, isLoading, data, comeback, excludedGroups]);

  return { summary, excludedGroups, isLoading };
}

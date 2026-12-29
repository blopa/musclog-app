import { useIsFocused } from 'expo-router';
import { useMemo } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import { TrainingBalanceService } from '@/database/services/TrainingBalanceService';
import { useComebackState } from '@/hooks/useComebackState';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useObservedSetting } from '@/hooks/useObservedSetting';
import { useTableQuery } from '@/hooks/useTableQuery';
import { BALANCE_SCORE_TABLES } from '@/utils/balanceScores';
import { summarizeTrainingBalance } from '@/utils/trainingBalance/summarizeTrainingBalance';
import type {
  TrainingBalanceData,
  TrainingBalanceGroup,
  TrainingBalanceSummary,
} from '@/utils/trainingBalance/types';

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
    tables: BALANCE_SCORE_TABLES.training,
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

    return summarizeTrainingBalance(data, { comeback, excludedGroups });
  }, [enabled, isLoading, data, comeback, excludedGroups]);

  return { summary, excludedGroups, isLoading };
}

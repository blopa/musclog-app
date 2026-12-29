import { useIsFocused } from 'expo-router';
import { useMemo } from 'react';

import {
  DietQualityService,
  type DietQualityWindowData,
} from '@/database/services/DietQualityService';
import { useTableQuery } from '@/hooks/useTableQuery';
import { evaluateDietQualityWithTrend } from '@/utils/dietQuality/scoreDietQuality';
import type { DietQualityWeeklyComparison } from '@/utils/dietQuality/types';

const DIET_QUALITY_TABLES = [
  'nutrition_logs',
  'foods',
  'user_metrics',
  'users',
  'nutrition_goals',
] as const;

const RELOAD_DEBOUNCE_MS = 300;

async function readWindowData(): Promise<DietQualityWindowData | null> {
  return DietQualityService.fetchWindowData();
}

export interface UseDietQualityOptions {
  enabled?: boolean;
}

export interface UseDietQualityResult {
  comparison: DietQualityWeeklyComparison | null;
  isLoading: boolean;
}

export function useDietQuality({
  enabled = true,
}: UseDietQualityOptions = {}): UseDietQualityResult {
  const isFocused = useIsFocused();
  const { data, isLoading } = useTableQuery<DietQualityWindowData | null>({
    tables: DIET_QUALITY_TABLES,
    load: readWindowData,
    empty: null,
    scope: 'useDietQuality',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
    holdReloads: !isFocused,
  });

  const comparison = useMemo(() => {
    if (!enabled || !data) {
      return null;
    }

    return evaluateDietQualityWithTrend(
      data.entries,
      data.currentWindowDayKeys,
      data.previousWindowDayKeys,
      data.profile
    );
  }, [enabled, data]);

  return { comparison, isLoading };
}

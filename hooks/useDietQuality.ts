import { useMemo } from 'react';

import {
  DietQualityRepository,
  type DietQualityWindowData,
} from '@/database/repositories/DietQualityRepository';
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
  return DietQualityRepository.fetchWindowData();
}

export interface UseDietQualityOptions {
  enabled?: boolean;
}

export interface UseDietQualityResult {
  comparison: DietQualityWeeklyComparison | null;
  isLoading: boolean;
}

export function useDietQuality(
  options: boolean | UseDietQualityOptions = true
): UseDietQualityResult {
  const enabled = typeof options === 'boolean' ? options : (options.enabled ?? true);

  const { data, isLoading } = useTableQuery<DietQualityWindowData | null>({
    tables: DIET_QUALITY_TABLES,
    load: readWindowData,
    empty: null,
    scope: 'useDietQuality',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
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

import { useIsFocused } from 'expo-router';

import { DietQualityService } from '@/database/services/DietQualityService';
import { useLocalToday } from '@/hooks/useLocalToday';
import { useTableQuery } from '@/hooks/useTableQuery';
import type { DietQualityWeeklyComparison } from '@/utils/dietQuality/types';

const DIET_QUALITY_TABLES = [
  'nutrition_logs',
  'foods',
  'food_portions',
  'user_metrics',
  'users',
  'nutrition_goals',
] as const;

const RELOAD_DEBOUNCE_MS = 300;

async function readComparison(): Promise<DietQualityWeeklyComparison | null> {
  return DietQualityService.loadComparison();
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
  const today = useLocalToday();
  const { data, isLoading } = useTableQuery<DietQualityWeeklyComparison | null>({
    tables: DIET_QUALITY_TABLES,
    load: readComparison,
    empty: null,
    key: String(today),
    scope: 'useDietQuality',
    enabled,
    debounceMs: RELOAD_DEBOUNCE_MS,
    holdReloads: !isFocused,
  });

  return { comparison: data, isLoading };
}

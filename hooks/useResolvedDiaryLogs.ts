import type { ResolvedLogEntry } from '@/components/nutrition/foodTypes';
import type Food from '@/database/models/Food';
import type NutritionLog from '@/database/models/NutritionLog';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

const NO_ENTRIES: ResolvedLogEntry[] = [];

export async function resolveDiaryLogEntries(logs: NutritionLog[]): Promise<ResolvedLogEntry[]> {
  return Promise.all(
    logs.map(async (log) => {
      let food: Food | null = null;
      try {
        food = await log.food;
      } catch {}

      const [nutrients, gramWeight, displayName] = await Promise.all([
        log.getNutrients(),
        log.getGramWeight(),
        log.getDisplayName(),
      ]);

      return { log, food, nutrients, gramWeight, displayName };
    })
  );
}

export function useResolvedDiaryLogs(logs: NutritionLog[]) {
  const { value, isLoading } = useKeyedAsync(logs, resolveDiaryLogEntries, NO_ENTRIES, {
    scope: 'FoodScreen.resolve',
  });

  return { resolvedLogs: value, isResolving: isLoading };
}

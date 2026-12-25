import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import {
  NutritionService,
  type RecentFood,
  type RecentFoodRef,
} from '@/database/services/NutritionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

type History = { refs: RecentFoodRef[]; items: RecentFood[] };

const NO_HISTORY: History = { refs: [], items: [] };

async function readHistory({ mealType }: Request): Promise<History> {
  const refs = await NutritionService.getRecentFoodRefs(undefined, mealType);

  return {
    refs,
    items: await NutritionService.getRecentFoodEntries(refs.slice(0, PAGE_SIZE)),
  };
}

export function useRecentFoodHistory(visible: boolean, mealType?: MealType) {
  const [request] = useKeyedState<Request | null>(
    (previous) => (visible ? { mealType } : (previous?.value ?? null)),
    [visible, mealType]
  );
  const first = useKeyedAsync(request, readHistory, NO_HISTORY, {
    scope: 'useRecentFoodHistory',
  });
  const { refs } = first.value;
  const fetchPage = useCallback(
    async (offset: number) => {
      const page = refs.slice(offset, offset + PAGE_SIZE);

      return {
        items: await NutritionService.getRecentFoodEntries(page),
        rowCount: page.length,
        hasMore: refs.length > offset + page.length,
      };
    },
    [refs]
  );
  const more = useAppendedPages({
    anchor: request,
    rowsBefore: Math.min(refs.length, PAGE_SIZE),
    hasMoreAfterAnchor: refs.length > PAGE_SIZE,
    enabled: !first.isLoading,
    scope: 'useRecentFoodHistory.loadMore',
    failureMessage: 'Failed to load more recent foods',
    fetchPage,
  });

  const entries = useMemo(() => {
    const byFoodId = new Map(
      [...first.value.items, ...more.items].map((entry) => [entry.food.id, entry])
    );

    return [...byFoodId.values()];
  }, [first.value, more.items]);

  return {
    entries,
    isLoading: first.isLoading,
    isLoadingMore: more.isLoadingMore,
    hasMore: more.hasMore,
    loadMore: more.loadMore,
  };
}

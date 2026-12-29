import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService, type RecentFood } from '@/database/services/NutritionService';
import { type AppendedPage, useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

const NO_PAGE: AppendedPage<RecentFood> = { items: [], rowCount: 0, hasMore: false };

async function readPage(
  { mealType }: Request,
  listed: readonly RecentFood[] = []
): Promise<AppendedPage<RecentFood>> {
  const refs = await NutritionService.getRecentFoodRefs(PAGE_SIZE + 1, {
    excludedFoodIds: listed.map(({ food }) => food.id),
    mealType,
  });
  const items = await NutritionService.getRecentFoodEntries(refs.slice(0, PAGE_SIZE));

  return { items, rowCount: items.length, hasMore: refs.length > PAGE_SIZE };
}

const readFirstPage = (request: Request) => readPage(request);

export function useRecentFoodHistory(visible: boolean, mealType?: MealType) {
  const [request] = useKeyedState<Request | null>(
    (previous) => (visible ? { mealType } : (previous?.value ?? null)),
    [visible, mealType]
  );
  const first = useKeyedAsync(request, readFirstPage, NO_PAGE, { scope: 'useRecentFoodHistory' });
  const fetchPage = useCallback(
    async (_offset: number, loaded: readonly RecentFood[]) =>
      request ? readPage(request, [...first.value.items, ...loaded]) : NO_PAGE,
    [request, first.value]
  );
  const more = useAppendedPages({
    anchor: request,
    rowsBefore: first.value.rowCount,
    hasMoreAfterAnchor: first.value.hasMore,
    enabled: !first.isLoading,
    scope: 'useRecentFoodHistory.loadMore',
    failureMessage: 'Failed to load more recent foods',
    fetchPage,
  });

  const entries = useMemo(() => [...first.value.items, ...more.items], [first.value, more.items]);

  return {
    entries,
    isLoading: first.isLoading,
    isLoadingMore: more.isLoadingMore,
    hasMore: more.hasMore,
    loadMore: more.loadMore,
  };
}

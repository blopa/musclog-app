import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

type Page = Awaited<ReturnType<typeof NutritionService.getRecentFoodsPage>>;

const NO_PAGE: Page = { items: [], rowCount: 0, hasMore: false };

function readPage({ mealType }: Request, offset = 0): Promise<Page> {
  return NutritionService.getRecentFoodsPage(offset, PAGE_SIZE, undefined, mealType);
}

const readFirstPage = (request: Request) => readPage(request);

export function useRecentFoodHistory(visible: boolean, mealType?: MealType) {
  const [request] = useKeyedState<Request | null>(
    (previous) => (visible ? { mealType } : (previous?.value ?? null)),
    [visible, mealType]
  );
  const first = useKeyedAsync(request, readFirstPage, NO_PAGE, { scope: 'useRecentFoodHistory' });
  const fetchPage = useCallback(
    async (offset: number) => (request ? readPage(request, offset) : NO_PAGE),
    [request]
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

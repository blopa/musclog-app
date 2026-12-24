import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService } from '@/database/services/NutritionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

type Page = Awaited<ReturnType<typeof NutritionService.getRecentFoodsPage>>;

const NO_PAGE: Page = { foodIds: [], items: [], hasMore: false };

function readPage({ mealType }: Request, excludedFoodIds: string[] = []): Promise<Page> {
  return NutritionService.getRecentFoodsPage(PAGE_SIZE, excludedFoodIds, undefined, mealType);
}

const readFirstPage = (request: Request) => readPage(request);

export function useRecentFoodHistory(visible: boolean, mealType?: MealType) {
  const [request] = useKeyedState<Request | null>(
    (previous) => (visible ? { mealType } : (previous?.value ?? null)),
    [visible, mealType]
  );
  const first = useKeyedAsync(request, readFirstPage, NO_PAGE, { scope: 'useRecentFoodHistory' });
  const fetchPage = useCallback(
    async (_offset: number, loaded: readonly Page[]) => {
      const page = request
        ? await readPage(
            request,
            [first.value, ...loaded].flatMap(({ foodIds }) => foodIds)
          )
        : NO_PAGE;

      return { items: [page], rowCount: page.foodIds.length, hasMore: page.hasMore };
    },
    [request, first.value]
  );
  const more = useAppendedPages({
    anchor: request,
    rowsBefore: first.value.foodIds.length,
    hasMoreAfterAnchor: first.value.hasMore,
    enabled: !first.isLoading,
    scope: 'useRecentFoodHistory.loadMore',
    failureMessage: 'Failed to load more recent foods',
    fetchPage,
  });

  const entries = useMemo(
    () => [first.value, ...more.items].flatMap(({ items }) => items),
    [first.value, more.items]
  );

  return {
    entries,
    isLoading: first.isLoading,
    isLoadingMore: more.isLoadingMore,
    hasMore: more.hasMore,
    loadMore: more.loadMore,
  };
}

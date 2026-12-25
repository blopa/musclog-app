import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService, type RecentFood } from '@/database/services/NutritionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

type Page = { foodIds: string[]; entries: RecentFood[]; hasMore: boolean };

const NO_PAGE: Page = { foodIds: [], entries: [], hasMore: false };

async function readPage({ mealType }: Request, listed: readonly Page[] = []): Promise<Page> {
  const refs = await NutritionService.getRecentFoodRefs(
    PAGE_SIZE + 1,
    listed.flatMap(({ foodIds }) => foodIds),
    undefined,
    mealType
  );
  const shown = refs.slice(0, PAGE_SIZE);

  return {
    foodIds: shown.map(({ foodId }) => foodId),
    entries: await NutritionService.getRecentFoodEntries(shown),
    hasMore: refs.length > PAGE_SIZE,
  };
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
      const page = request ? await readPage(request, [first.value, ...loaded]) : NO_PAGE;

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
    () => [first.value, ...more.items].flatMap((page) => page.entries),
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

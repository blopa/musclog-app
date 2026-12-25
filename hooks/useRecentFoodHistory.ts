import { useCallback, useMemo } from 'react';

import type { MealType } from '@/database/models/NutritionLog';
import { NutritionService, type RecentFood } from '@/database/services/NutritionService';
import { useAppendedPages } from '@/hooks/useAppendedPages';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useKeyedState } from '@/hooks/useKeyedState';

const PAGE_SIZE = 50;

type Request = { mealType?: MealType };

type Row = { foodId: string; entry?: RecentFood };

type Page = { rows: Row[]; hasMore: boolean };

const NO_PAGE: Page = { rows: [], hasMore: false };

async function readPage({ mealType }: Request, listed: readonly Row[] = []): Promise<Page> {
  const refs = await NutritionService.getRecentFoodRefs(PAGE_SIZE + 1, {
    excludedFoodIds: listed.map(({ foodId }) => foodId),
    mealType,
  });
  const shown = refs.slice(0, PAGE_SIZE);
  const entries = await NutritionService.getRecentFoodEntries(shown);
  const entryByFoodId = new Map(entries.map((entry) => [entry.food.id, entry]));

  return {
    rows: shown.map(({ foodId }) => ({ foodId, entry: entryByFoodId.get(foodId) })),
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
    async (_offset: number, loaded: readonly Row[]) => {
      const page = request ? await readPage(request, [...first.value.rows, ...loaded]) : NO_PAGE;

      return { items: page.rows, rowCount: page.rows.length, hasMore: page.hasMore };
    },
    [request, first.value]
  );
  const more = useAppendedPages({
    anchor: request,
    rowsBefore: first.value.rows.length,
    hasMoreAfterAnchor: first.value.hasMore,
    enabled: !first.isLoading,
    scope: 'useRecentFoodHistory.loadMore',
    failureMessage: 'Failed to load more recent foods',
    fetchPage,
  });

  const entries = useMemo(
    () => [...first.value.rows, ...more.items].flatMap(({ entry }) => (entry ? [entry] : [])),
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

import type FoodPortion from '@/database/models/FoodPortion';
import type {
  UseFoodPortionsParams,
  UseFoodPortionsResultAll,
  UseFoodPortionsResultPaginated,
} from '@/hooks/useFoodPortions';

// Deliberately empty; the selector still uses its real built-in/default quick sizes.
const result: UseFoodPortionsResultAll = {
  portions: [],
  allGlobalPortions: [],
  isLoading: false,
  error: null,
  refresh: async () => {},
};

const paginated: UseFoodPortionsResultPaginated = {
  ...result,
  isLoadingMore: false,
  hasMore: false,
  loadMore: async () => {},
};

// Match the hook's public helper contract for stories that supply their own portions.
export const FoodPortionUtils = {
  getDefaultPortion: (portions: FoodPortion[]): FoodPortion | null =>
    portions.find((p) => p.resolvedSource === 'basic' && p.gramWeight === 100) ??
    portions.find((p) => p.resolvedSource === 'basic') ??
    null,
  getNonDefaultPortions: (portions: FoodPortion[]) =>
    portions.filter((p) => p.resolvedSource !== 'basic'),
  sortPortions: (portions: FoodPortion[]) =>
    [...portions].sort((a, b) => {
      const aApp = a.resolvedSource === 'basic';
      const bApp = b.resolvedSource === 'basic';
      if (aApp !== bApp) {
        return aApp ? -1 : 1;
      }

      return a.name.localeCompare(b.name);
    }),
};

export function useFoodPortions(
  params?: UseFoodPortionsParams & { mode?: 'all' }
): UseFoodPortionsResultAll;
export function useFoodPortions(
  params: UseFoodPortionsParams & { mode: 'paginated' }
): UseFoodPortionsResultPaginated;
export function useFoodPortions(params?: UseFoodPortionsParams) {
  return params?.mode === 'paginated' ? paginated : result;
}

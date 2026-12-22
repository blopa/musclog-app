import type { UseFoodPortionsResultAll } from '@/hooks/useFoodPortions';

// Deliberately empty; the selector still uses its real built-in/default quick sizes.
const result: UseFoodPortionsResultAll = {
  portions: [],
  allGlobalPortions: [],
  isLoading: false,
  error: null,
  refresh: async () => {},
};

export function useFoodPortions() {
  return result;
}

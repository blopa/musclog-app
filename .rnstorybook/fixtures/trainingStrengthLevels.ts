import type { UseStrengthLevelsResult } from '@/hooks/useStrengthLevels';
// The real card renders its "log a weigh-in" state, not a fictional strength calculation.
export function useStrengthLevels(): UseStrengthLevelsResult {
  return { grades: new Map(), performedWithoutWeighIn: true, isLoading: false };
}

import type { useWorkoutFueling as useProductionWorkoutFueling } from '@/hooks/useWorkoutFueling';

/** Synthetic nutrition calculation, independent of the current user's diary. */
export function useWorkoutFueling(
  _startedAt?: number
): ReturnType<typeof useProductionWorkoutFueling> {
  return { status: 'low', totalCarbs: 38, windowHours: 4, isLoading: false };
}

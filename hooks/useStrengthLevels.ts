import {
  EMPTY_STRENGTH_STATE,
  type ExerciseStrengthGrade,
  StrengthLevelRepository,
} from '@/database/repositories/StrengthLevelRepository';
import { useTableQuery } from '@/hooks/useTableQuery';

const STRENGTH_TABLES = [
  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'user_metrics',
] as const;

export interface UseStrengthLevelsOptions {
  enabled?: boolean;
}

export interface UseStrengthLevelsResult {
  grades: ReadonlyMap<string, ExerciseStrengthGrade>;
  performedWithoutWeighIn: boolean;
  isLoading: boolean;
}

export function useStrengthLevels(
  exerciseIds: readonly string[],
  { enabled = true }: UseStrengthLevelsOptions = {}
): UseStrengthLevelsResult {
  const idKey = [...new Set(exerciseIds)].sort().join('|');
  const { data, isLoading } = useTableQuery({
    tables: STRENGTH_TABLES,
    key: idKey,
    enabled: enabled && idKey !== '',
    load: () => StrengthLevelRepository.fetchGradeState(idKey.split('|'), Date.now()),
    empty: EMPTY_STRENGTH_STATE,
    scope: 'useStrengthLevels',
  });

  return {
    grades: data.grades,
    performedWithoutWeighIn: data.performedWithoutWeighIn,
    isLoading,
  };
}

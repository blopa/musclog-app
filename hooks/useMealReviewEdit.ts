import { useCallback, useMemo } from 'react';

import { useKeyedState } from '@/hooks/useKeyedState';
import type { MealReviewEdit, MealReviewEditState } from '@/hooks/useMealReviewFoods';
import type { TrackMealIngredient } from '@/utils/coachAI';

export function useMealReviewEdit(
  ingredients: TrackMealIngredient[],
  initialChangedRows?: number[]
): MealReviewEditState {
  const [edit, setEdit] = useKeyedState<MealReviewEdit>(
    () => ({ changedRows: initialChangedRows }),
    [ingredients]
  );
  const onEdit = useCallback(
    (patch: MealReviewEdit) => setEdit((current) => ({ ...current, ...patch })),
    [setEdit]
  );

  return useMemo(() => ({ edit, onEdit }), [edit, onEdit]);
}

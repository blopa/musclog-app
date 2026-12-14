import { useCallback, useEffect, useRef, useState } from 'react';

import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { handleError } from '@/utils/handleError';

export type AddFoodFollowUp =
  | { kind: 'favorite'; meal: Meal; mealType: MealType }
  | {
      kind: 'quickTrack' | 'externalLog' | 'savedForLater';
      mealType?: MealType;
    };

async function readHasSavedMeals(): Promise<boolean | null> {
  try {
    return await SavedForLaterService.hasAnyGroups();
  } catch (error) {
    handleError(error, 'useAddFoodSheet.readHasSavedMeals', { showSnackbar: false });

    return null;
  }
}

export function useAddFoodSheet(sheetVisible: boolean) {
  const [panel, setPanel] = useState<AddFoodFollowUp | null>(null);
  const [hasSavedMeals, setHasSavedMeals] = useState(false);
  const loadedRef = useRef(false);

  const refreshSavedMeals = useCallback(async () => {
    const hasGroups = await readHasSavedMeals();
    if (hasGroups !== null) {
      setHasSavedMeals(hasGroups);
    }
  }, []);

  useEffect(() => {
    if (loadedRef.current && !sheetVisible) {
      return;
    }

    loadedRef.current = true;
    let cancelled = false;
    void readHasSavedMeals().then((hasGroups) => {
      if (!cancelled && hasGroups !== null) {
        setHasSavedMeals(hasGroups);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sheetVisible]);

  const openFavoriteMeal = useCallback(
    (meal: Meal, mealType: MealType) => setPanel({ kind: 'favorite', meal, mealType }),
    []
  );
  const openQuickTrack = useCallback(
    (mealType: MealType) => setPanel({ kind: 'quickTrack', mealType }),
    []
  );
  const openExternalLogForMeal = useCallback(
    (mealType: MealType) => setPanel({ kind: 'externalLog', mealType }),
    []
  );
  const openSavedForLater = useCallback(
    (mealType: MealType) => setPanel({ kind: 'savedForLater', mealType }),
    []
  );
  const openExternalLog = useCallback(() => setPanel({ kind: 'externalLog' }), []);
  const closePanel = useCallback(() => setPanel(null), []);

  return {
    rows: {
      hasSavedMeals,
      onFavoriteMealPress: openFavoriteMeal,
      onTrackFromSavedPress: openSavedForLater,
      onQuickTrackMealPress: openQuickTrack,
      onTrackWithExternalAiPress: openExternalLogForMeal,
    },
    panel,
    openExternalLog,
    closePanel,
    refreshSavedMeals,
  };
}

export type AddFoodSheetState = ReturnType<typeof useAddFoodSheet>;

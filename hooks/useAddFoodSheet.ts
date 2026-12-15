import { useCallback, useEffect, useRef, useState } from 'react';

import type Meal from '@/database/models/Meal';
import type { MealType } from '@/database/models/NutritionLog';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import { handleError } from '@/utils/handleError';

export const ADD_FOOD_SHEET_REOPEN_MS = 350;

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

export function useAddFoodSheet(sheetVisible: boolean, reopen: (mealType: MealType) => void) {
  const [panel, setPanel] = useState<AddFoodFollowUp | null>(null);
  const [hasSavedMeals, setHasSavedMeals] = useState(false);
  const loadedRef = useRef(false);
  const returnMealTypeRef = useRef<MealType | null>(null);
  const reopenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(
    () => () => {
      if (reopenTimerRef.current) {
        clearTimeout(reopenTimerRef.current);
      }
    },
    []
  );

  const stayClosed = useCallback(() => {
    returnMealTypeRef.current = null;
  }, []);

  const returnToSheet = useCallback(() => {
    const mealType = returnMealTypeRef.current;
    if (mealType === null) {
      return;
    }

    returnMealTypeRef.current = null;
    reopenTimerRef.current = setTimeout(() => {
      reopenTimerRef.current = null;
      reopen(mealType);
    }, ADD_FOOD_SHEET_REOPEN_MS);
  }, [reopen]);

  const withReturn = useCallback(
    (open: (mealType: MealType) => void) => (mealType: MealType) => {
      returnMealTypeRef.current = mealType;
      open(mealType);
    },
    []
  );

  const openFavoriteMeal = useCallback((meal: Meal, mealType: MealType) => {
    returnMealTypeRef.current = mealType;
    setPanel({ kind: 'favorite', meal, mealType });
  }, []);
  const openQuickTrack = useCallback((mealType: MealType) => {
    returnMealTypeRef.current = mealType;
    setPanel({ kind: 'quickTrack', mealType });
  }, []);
  const openExternalLogForMeal = useCallback((mealType: MealType) => {
    returnMealTypeRef.current = mealType;
    setPanel({ kind: 'externalLog', mealType });
  }, []);
  const openSavedForLater = useCallback((mealType: MealType) => {
    returnMealTypeRef.current = mealType;
    setPanel({ kind: 'savedForLater', mealType });
  }, []);
  const openExternalLog = useCallback(() => {
    returnMealTypeRef.current = null;
    setPanel({ kind: 'externalLog' });
  }, []);
  const closePanel = useCallback(() => {
    setPanel(null);
    returnToSheet();
  }, [returnToSheet]);
  const completePanel = useCallback(() => {
    setPanel(null);
    stayClosed();
  }, [stayClosed]);

  return {
    openFavoriteMeal,
    rows: {
      hasSavedMeals,
      onTrackFromSavedPress: openSavedForLater,
      onQuickTrackMealPress: openQuickTrack,
      onTrackWithExternalAiPress: openExternalLogForMeal,
    },
    panel,
    openExternalLog,
    closePanel,
    completePanel,
    refreshSavedMeals,
    withReturn,
    returnToSheet,
    stayClosed,
  };
}

export type AddFoodSheetState = ReturnType<typeof useAddFoodSheet>;

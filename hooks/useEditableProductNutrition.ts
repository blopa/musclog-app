import { roundToDecimalPlaces } from 'platework/src/utils/roundDecimal';
import { useCallback, useMemo } from 'react';

import { useSubModalState } from '@/hooks/useSubModalVisibility';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import { microsFromNutrition, type ProductNutritionPer100g } from '@/utils/externalFoodProduct';
import type { FoodEditUpdates } from '@/utils/foodEditForm';
import {
  applyInferredCaloriesFromMacrosIfNeeded,
  inferCaloriesFromMacrosPer100g,
  toFiniteMacro,
} from '@/utils/inferCaloriesFromMacros';
import type { MicrosData } from '@/utils/microsData';

type UseEditableProductNutritionParams = {
  visible: boolean;
  rawNutritionalData: ProductNutritionPer100g;
  baseMicrosPer100g?: MicrosData;
  canShowCalorieWarning?: boolean;
  onFavoriteChange?: (isFavorite: boolean) => void;
};

/**
 * Shared draft-editing state and calorie-consistency checks for food/product detail modals.
 */
export function useEditableProductNutrition({
  visible,
  rawNutritionalData,
  baseMicrosPer100g,
  canShowCalorieWarning = true,
  onFavoriteChange,
}: UseEditableProductNutritionParams) {
  const baseNutritionalData = useMemo(
    () => applyInferredCaloriesFromMacrosIfNeeded(rawNutritionalData),
    [rawNutritionalData]
  );

  const resolvedBaseMicrosPer100g = useMemo(
    (): MicrosData => baseMicrosPer100g ?? microsFromNutrition(rawNutritionalData),
    [baseMicrosPer100g, rawNutritionalData]
  );

  const inferredCaloriesPer100g = useMemo(
    () =>
      inferCaloriesFromMacrosPer100g(
        rawNutritionalData.protein,
        rawNutritionalData.carbs,
        rawNutritionalData.fat,
        rawNutritionalData.fiber,
        rawNutritionalData.micros?.alcohol
      ),
    [
      rawNutritionalData.protein,
      rawNutritionalData.carbs,
      rawNutritionalData.fat,
      rawNutritionalData.fiber,
      rawNutritionalData.micros?.alcohol,
    ]
  );

  const [editedOverrides, setEditedOverrides] = useSubModalState<EditedFoodOverrides | null>(
    visible,
    null
  );

  const handleAcceptInferredCalories = useCallback(() => {
    setEditedOverrides((prev) => ({
      ...prev,
      calories: roundToDecimalPlaces(inferredCaloriesPer100g, 2),
    }));
  }, [inferredCaloriesPer100g, setEditedOverrides]);

  const handleSaveDraft = useCallback(
    (updates: FoodEditUpdates) => {
      if (onFavoriteChange) {
        const { isFavorite: favorite, ...foodUpdates } = updates;
        if (Object.keys(foodUpdates).length > 0) {
          setEditedOverrides((prev) => ({
            ...(prev ?? {}),
            ...foodUpdates,
          }));
        }

        if (favorite !== undefined) {
          onFavoriteChange(favorite);
        }

        return;
      }

      if (Object.keys(updates).length > 0) {
        setEditedOverrides((prev) => ({
          ...(prev ?? {}),
          ...updates,
        }));
      }
    },
    [onFavoriteChange, setEditedOverrides]
  );

  const effectiveMicrosPer100g = useMemo(
    () => ({
      ...resolvedBaseMicrosPer100g,
      ...(editedOverrides?.micros ?? {}),
    }),
    [resolvedBaseMicrosPer100g, editedOverrides?.micros]
  );

  const showCaloriesTooLowWarning = useMemo(() => {
    const rawCal = toFiniteMacro(rawNutritionalData.calories);
    return (
      canShowCalorieWarning &&
      rawCal > 0 &&
      inferredCaloriesPer100g > 0 &&
      (rawCal < inferredCaloriesPer100g * 0.7 || rawCal > inferredCaloriesPer100g * 1.3) &&
      editedOverrides?.calories == null
    );
  }, [
    canShowCalorieWarning,
    rawNutritionalData.calories,
    inferredCaloriesPer100g,
    editedOverrides?.calories,
  ]);

  const nutritionalData = useMemo(() => {
    const macroBase =
      editedOverrides &&
      (editedOverrides.calories != null ||
        editedOverrides.protein != null ||
        editedOverrides.carbs != null ||
        editedOverrides.fat != null ||
        editedOverrides.fiber != null)
        ? {
            ...baseNutritionalData,
            calories: editedOverrides.calories ?? baseNutritionalData.calories,
            protein: editedOverrides.protein ?? baseNutritionalData.protein,
            carbs: editedOverrides.carbs ?? baseNutritionalData.carbs,
            fat: editedOverrides.fat ?? baseNutritionalData.fat,
            fiber: editedOverrides.fiber ?? baseNutritionalData.fiber,
          }
        : baseNutritionalData;

    const { micros, ...macros } = macroBase;

    return { ...effectiveMicrosPer100g, ...macros };
  }, [baseNutritionalData, editedOverrides, effectiveMicrosPer100g]);

  return {
    editedOverrides,
    baseNutritionalData,
    effectiveMicrosPer100g,
    nutritionalData,
    inferredCaloriesPer100g,
    showCaloriesTooLowWarning,
    handleAcceptInferredCalories,
    handleSaveDraft,
  };
}

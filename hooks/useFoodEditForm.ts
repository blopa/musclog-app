import { useCallback } from 'react';

import {
  type MicronutrientFormStrings,
  parseMicronutrientFormStringsToPartial,
} from '@/components/MicronutrientsExpandableSection';
import type { EnergyUnit } from '@/constants/settings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import type { EditedFoodOverrides } from '@/types/foodEditing';
import { displayToEnergyKcal } from '@/utils/energyUnit';
import {
  parseLocalizedDecimalString,
  sanitizeLocalizedDecimalInput,
} from '@/utils/localizedDecimalInput';
import { roundToDecimalPlaces } from '@/utils/roundDecimal';

export type EditFormState = {
  name: string;
  barcode: string;
  description: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fiber: string;
  micronutrients: MicronutrientFormStrings;
};

type NumericField = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber';

type UseFoodEditFormParams = {
  visible: boolean;
  decimalSeparator: ',' | '.';
  energyUnit?: EnergyUnit;
  inferredCaloriesPer100g: number;
};

export function useFoodEditForm({
  visible,
  decimalSeparator,
  energyUnit = 'kcal',
  inferredCaloriesPer100g,
}: UseFoodEditFormParams) {
  const [editedOverrides, setEditedOverrides] = useSubModalState<EditedFoodOverrides | null>(
    visible,
    null
  );
  const [editForm, setEditForm] = useSubModalState<EditFormState | null>(visible, null);
  const [isEditPopUpVisible, setIsEditPopUpVisible] = useSubModalVisibility(visible);
  const [editMicroOpen, setEditMicroOpen] = useSubModalVisibility(visible);

  const openEditPopUp = useCallback(
    (initialForm: EditFormState) => {
      setEditForm(initialForm);
      setEditMicroOpen(false);
      setIsEditPopUpVisible(true);
    },
    [setEditForm, setEditMicroOpen, setIsEditPopUpVisible]
  );

  const closeEditPopUp = useCallback(() => {
    setEditForm(null);
    setIsEditPopUpVisible(false);
    setEditMicroOpen(false);
  }, [setEditForm, setEditMicroOpen, setIsEditPopUpVisible]);

  const saveEditPopUp = useCallback(() => {
    if (!editForm) {
      return;
    }

    const cal = displayToEnergyKcal(
      parseLocalizedDecimalString(editForm.calories, decimalSeparator),
      energyUnit
    );
    const pro = parseLocalizedDecimalString(editForm.protein, decimalSeparator);
    const carb = parseLocalizedDecimalString(editForm.carbs, decimalSeparator);
    const f = parseLocalizedDecimalString(editForm.fat, decimalSeparator);
    const fib = parseLocalizedDecimalString(editForm.fiber, decimalSeparator);

    setEditedOverrides({
      name: editForm.name.trim() || undefined,
      barcode: editForm.barcode.trim() || undefined,
      description: editForm.description.trim() || undefined,
      calories: Number.isFinite(cal) ? cal : undefined,
      protein: Number.isFinite(pro) ? pro : undefined,
      carbs: Number.isFinite(carb) ? carb : undefined,
      fat: Number.isFinite(f) ? f : undefined,
      fiber: Number.isFinite(fib) ? fib : undefined,
      micros: parseMicronutrientFormStringsToPartial(editForm.micronutrients, decimalSeparator),
    });
    setEditForm(null);
    setIsEditPopUpVisible(false);
  }, [
    editForm,
    decimalSeparator,
    energyUnit,
    setEditForm,
    setEditedOverrides,
    setIsEditPopUpVisible,
  ]);

  const acceptInferredCalories = useCallback(() => {
    setEditedOverrides((prev) => ({
      ...prev,
      calories: roundToDecimalPlaces(inferredCaloriesPer100g, 2),
    }));
  }, [inferredCaloriesPer100g, setEditedOverrides]);

  const handleEditFormNumericChange = useCallback(
    (field: NumericField) => (value: string) => {
      const numericValue = sanitizeLocalizedDecimalInput(value, decimalSeparator, 2);
      setEditForm((prev) => (prev ? { ...prev, [field]: numericValue } : null));
    },
    [decimalSeparator, setEditForm]
  );

  return {
    editedOverrides,
    editForm,
    setEditForm,
    isEditPopUpVisible,
    editMicroOpen,
    setEditMicroOpen,
    openEditPopUp,
    closeEditPopUp,
    saveEditPopUp,
    acceptInferredCalories,
    handleEditFormNumericChange,
  };
}

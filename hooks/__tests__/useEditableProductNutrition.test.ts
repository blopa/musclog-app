/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useEditableProductNutrition } from '@/hooks/useEditableProductNutrition';
import { EMPTY_PRODUCT_NUTRITION, type ProductNutritionPer100g } from '@/utils/externalFoodProduct';

const sampleNutrition: ProductNutritionPer100g = {
  ...EMPTY_PRODUCT_NUTRITION,
  calories: 200,
  protein: 10,
  carbs: 20,
  fat: 8,
  fiber: 4,
  micros: { sugar: 6, saturatedFat: 2, sodium: 0.3, potassium: 0.25 },
};

describe('useEditableProductNutrition', () => {
  it('merges macro and micronutrient draft overrides onto base nutrition', () => {
    const { result } = renderHook(() =>
      useEditableProductNutrition({
        visible: true,
        rawNutritionalData: sampleNutrition,
      })
    );

    expect(result.current.nutritionalData).toMatchObject({
      calories: 200,
      protein: 10,
      carbs: 20,
      fat: 8,
      fiber: 4,
      sugar: 6,
      saturatedFat: 2,
      sodium: 0.3,
      potassium: 0.25,
    });
    expect(result.current.nutritionalData.zinc).toBeUndefined();
    expect(result.current.nutritionalData.alcohol).toBeUndefined();

    act(() => {
      result.current.handleSaveDraft({
        carbs: 25,
        isFavorite: true,
        micros: { sugar: 9, zinc: 1.5 },
      });
    });

    expect(result.current.editedOverrides).toEqual({
      carbs: 25,
      isFavorite: true,
      micros: { sugar: 9, zinc: 1.5 },
    });
    expect(result.current.nutritionalData.carbs).toBe(25);
    expect(result.current.nutritionalData.sugar).toBe(9);
    expect(result.current.nutritionalData.zinc).toBe(1.5);
    expect(result.current.effectiveMicrosPer100g).toEqual({
      sugar: 9,
      saturatedFat: 2,
      sodium: 0.3,
      potassium: 0.25,
      zinc: 1.5,
    });
  });

  it('routes isFavorite to onFavoriteChange when provided', () => {
    const onFavoriteChange = jest.fn();
    const { result } = renderHook(() =>
      useEditableProductNutrition({
        visible: true,
        rawNutritionalData: sampleNutrition,
        onFavoriteChange,
      })
    );

    act(() => {
      result.current.handleSaveDraft({
        name: 'Custom Oats',
        isFavorite: true,
      });
    });

    expect(onFavoriteChange).toHaveBeenCalledWith(true);
    expect(result.current.editedOverrides).toEqual({ name: 'Custom Oats' });
  });

  it('flags calories outside the 0.7/1.3 inferred bounds and clears warning when accepted', () => {
    const mismatched: ProductNutritionPer100g = {
      ...EMPTY_PRODUCT_NUTRITION,
      calories: 50,
      protein: 20,
      carbs: 30,
      fat: 10,
      fiber: 0,
    };

    const { result } = renderHook(() =>
      useEditableProductNutrition({
        visible: true,
        rawNutritionalData: mismatched,
      })
    );

    expect(result.current.inferredCaloriesPer100g).toBeGreaterThan(200);
    expect(result.current.showCaloriesTooLowWarning).toBe(true);

    act(() => {
      result.current.handleAcceptInferredCalories();
    });

    expect(result.current.showCaloriesTooLowWarning).toBe(false);
    expect(result.current.nutritionalData.calories).toBe(result.current.inferredCaloriesPer100g);
  });

  it('hides calorie warning when canShowCalorieWarning is false and resets overrides on close', () => {
    const mismatched: ProductNutritionPer100g = {
      ...EMPTY_PRODUCT_NUTRITION,
      calories: 50,
      protein: 20,
      carbs: 30,
      fat: 10,
      fiber: 0,
    };

    const { result, rerender } = renderHook(
      ({ visible, canShow }: { visible: boolean; canShow: boolean }) =>
        useEditableProductNutrition({
          visible,
          rawNutritionalData: mismatched,
          canShowCalorieWarning: canShow,
        }),
      { initialProps: { visible: true, canShow: false } }
    );

    expect(result.current.showCaloriesTooLowWarning).toBe(false);

    act(() => {
      result.current.handleSaveDraft({ name: 'Temp' });
    });
    expect(result.current.editedOverrides).toEqual({ name: 'Temp' });

    rerender({ visible: false, canShow: true });
    rerender({ visible: true, canShow: true });
    expect(result.current.editedOverrides).toBeNull();
    expect(result.current.showCaloriesTooLowWarning).toBe(true);
  });
});

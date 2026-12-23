/**
 * @jest-environment jsdom
 */

import { act, renderHook } from '@testing-library/react';

import { useShareEdit } from '@/hooks/useShareEdit';
import { removeReviewExercise, swapReviewExercise } from '@/utils/planReview/model';
import type {
  FoodShareEnvelope,
  MealShareEnvelope,
  NutritionDayShareEnvelope,
  WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';

function mealEnvelope(): MealShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'meal',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'meals',
    rootId: 'meal-1',
    records: {
      meals: [{ id: 'meal-1', name: 'Lunch', nutrition_basis: 'per_recipe' }],
      foods: [
        {
          id: 'food-1',
          name: 'Oats',
          nutrition_basis: 'per_100g',
          calories: 380,
          protein: 13,
          carbs: 67,
          fat: 7,
          fiber: 10,
        },
        {
          id: 'food-2',
          name: 'Milk',
          nutrition_basis: 'per_100g',
          calories: 60,
          protein: 3,
          carbs: 5,
          fat: 3,
          fiber: 0,
        },
      ],
      meal_foods: [
        { id: 'mf-1', meal_id: 'meal-1', food_id: 'food-1', amount: 100 },
        { id: 'mf-2', meal_id: 'meal-1', food_id: 'food-2', amount: 200 },
      ],
      food_portions: [],
    },
    summary: {
      name: 'Lunch',
      nutritionBasis: 'per_recipe',
      hasImage: false,
      totals: { calories: 500, protein: 19, carbs: 77, fat: 13, fiber: 10 },
      ingredients: [
        { name: 'Oats', amount: 100, unit: 'g', calories: 380 },
        { name: 'Milk', amount: 200, unit: 'g', calories: 120 },
      ],
    },
  };
}

function dayEnvelope(): NutritionDayShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'nutritionDay',
    kindVersion: 1,
    createdAtMs: 1,
    records: {
      foods: [
        {
          id: 'food-1',
          name: 'Oats',
          nutrition_basis: 'per_100g',
          calories: 380,
          protein: 13,
          carbs: 67,
          fat: 7,
          fiber: 10,
        },
        {
          id: 'food-2',
          name: 'Egg',
          nutrition_basis: 'per_100g',
          calories: 150,
          protein: 13,
          carbs: 1,
          fat: 11,
          fiber: 0,
        },
      ],
      food_portions: [],
      nutrition_logs: [
        {
          id: 'log-1',
          food_id: 'food-1',
          type: 'breakfast',
          amount: 100,
          logged_food_name: 'Oats',
          logged_calories: 380,
          logged_protein: 13,
          logged_carbs: 67,
          logged_fat: 7,
          logged_fiber: 10,
          snapshot_basis: 'per_100g',
        },
        {
          id: 'log-2',
          food_id: 'food-2',
          type: 'lunch',
          amount: 100,
          logged_food_name: 'Egg',
          logged_calories: 150,
          logged_protein: 13,
          logged_carbs: 1,
          logged_fat: 11,
          logged_fiber: 0,
          snapshot_basis: 'per_100g',
        },
      ],
    },
    summary: {
      dayKey: '2026-12-20',
      totals: { calories: 530, protein: 26, carbs: 68, fat: 18, fiber: 10 },
      entries: [],
    },
  };
}

function workoutEnvelope(): WorkoutShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'workout',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'workout_templates',
    rootId: 'wt-1',
    records: {
      workout_templates: [{ id: 'wt-1', name: 'Push' }],
      exercises: [
        { id: 'ex-1', name: 'Bench Press', equipment_type: 'barbell' },
        { id: 'ex-2', name: 'Push-up', equipment_type: 'bodyweight' },
      ],
      workout_template_exercises: [
        { id: 'wte-1', template_id: 'wt-1', exercise_id: 'ex-1', exercise_order: 0 },
        { id: 'wte-2', template_id: 'wt-1', exercise_id: 'ex-2', exercise_order: 1 },
      ],
      workout_template_sets: [
        {
          id: 'wts-1',
          template_exercise_id: 'wte-1',
          set_order: 1,
          target_reps: 8,
          target_weight: 60,
        },
        {
          id: 'wts-2',
          template_exercise_id: 'wte-2',
          set_order: 1,
          target_reps: 15,
          target_weight: 0,
        },
      ],
    },
    summary: {
      name: 'Push',
      workouts: [{ name: 'Push', exerciseCount: 2 }],
    },
  };
}

function foodEnvelope(): FoodShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'food',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'foods',
    rootId: 'food-shared',
    records: {
      foods: [
        {
          id: 'food-shared',
          name: 'Shared Oats',
          nutrition_basis: 'per_100g',
          calories: 380,
          protein: 13,
          carbs: 67,
          fat: 7,
          fiber: 10,
        },
      ],
    },
    summary: {
      name: 'Shared Oats',
      nutritionBasis: 'per_100g',
      nutrients: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
      hasImage: false,
      portions: [],
    },
  };
}

describe('useShareEdit', () => {
  it('deduplicates and prunes localFoodIds when foods are replaced or removed in a meal share', () => {
    const received = mealEnvelope();
    const { result } = renderHook(() => useShareEdit(received));

    act(() => {
      result.current.onEdit({
        kind: 'meal',
        change: {
          type: 'update',
          rowId: 'mf-1',
          draft: {
            name: 'Local oats',
            grams: 100,
            nutritionPer100g: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
            food: { kind: 'local', foodId: 'local-a' },
          },
        },
      });
    });
    expect(result.current.localFoodIds).toEqual(['local-a']);

    // Picking the same local food on another row does not duplicate its ID.
    act(() => {
      result.current.onEdit({
        kind: 'meal',
        change: {
          type: 'update',
          rowId: 'mf-2',
          draft: {
            name: 'Local oats',
            grams: 100,
            nutritionPer100g: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
            food: { kind: 'local', foodId: 'local-a' },
          },
        },
      });
    });
    expect(result.current.localFoodIds).toEqual(['local-a']);

    // Replacing mf-1 with local-b keeps both live IDs.
    act(() => {
      result.current.onEdit({
        kind: 'meal',
        change: {
          type: 'update',
          rowId: 'mf-1',
          draft: {
            name: 'Local rice',
            grams: 100,
            nutritionPer100g: { calories: 130, protein: 3, carbs: 28, fat: 0, fiber: 0 },
            food: { kind: 'local', foodId: 'local-b' },
          },
        },
      });
    });
    expect(result.current.localFoodIds).toEqual(['local-a', 'local-b']);

    // Removing mf-2 prunes local-a because it is no longer referenced in records.foods.
    act(() => {
      result.current.onEdit({ kind: 'meal', change: { type: 'remove', rowId: 'mf-2' } });
    });
    expect(result.current.localFoodIds).toEqual(['local-b']);
  });

  it('prunes localFoodIds on nutritionDay removal', () => {
    const received = dayEnvelope();
    const { result } = renderHook(() => useShareEdit(received));

    act(() => {
      result.current.onEdit({
        kind: 'nutritionDay',
        change: {
          type: 'update',
          rowId: 'log-1',
          draft: {
            name: 'Local oats',
            grams: 100,
            nutritionPer100g: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
            food: { kind: 'local', foodId: 'local-day-food' },
          },
        },
      });
    });
    expect(result.current.localFoodIds).toEqual(['local-day-food']);

    act(() => {
      result.current.onEdit({ kind: 'nutritionDay', change: { type: 'remove', rowId: 'log-1' } });
    });
    expect(result.current.localFoodIds).toEqual([]);
  });

  it('deduplicates and prunes localExerciseIds on workout edits via onEdit and legacy edit', () => {
    const received = workoutEnvelope();
    const { result } = renderHook(() => useShareEdit(received));

    act(() => {
      result.current.edit(
        swapReviewExercise(
          { workout: 0, exercise: 0 },
          { id: 'local-ex-1', name: 'Local Bench', equipmentType: 'barbell' }
        )
      );
    });
    expect(result.current.localExerciseIds).toEqual(['local-ex-1']);

    act(() => {
      result.current.onEdit({
        kind: 'workout',
        change: removeReviewExercise({ workout: 0, exercise: 0 }),
      });
    });
    expect(result.current.localExerciseIds).toEqual([]);
  });

  it('handles food useOwn and useShared via unified onEdit', () => {
    const received = foodEnvelope();
    const { result } = renderHook(() => useShareEdit(received));

    act(() => {
      result.current.onEdit({
        kind: 'food',
        change: {
          type: 'useOwn',
          food: {
            id: 'own-1',
            name: 'My Oats',
            basis: 'per_100g',
            nutrients: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
          },
        },
      });
    });
    expect(result.current.envelope?.rootId).toBe('own-1');
    expect(result.current.localFoodIds).toEqual(['own-1']);

    act(() => {
      result.current.onEdit({ kind: 'food', change: { type: 'useShared' } });
    });
    expect(result.current.envelope).toBe(received);
    expect(result.current.localFoodIds).toEqual([]);
  });
});

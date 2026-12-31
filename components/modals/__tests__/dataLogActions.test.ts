import { readFileSync } from 'fs';
import { join } from 'path';

import type { TFunction } from 'i18next';

import { ChatService } from '@/database/services/ChatService';
import { ExerciseService } from '@/database/services/ExerciseService';
import { FoodPortionService } from '@/database/services/FoodPortionService';
import { FoodService } from '@/database/services/FoodService';
import { MealService } from '@/database/services/MealService';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { WorkoutTemplateService } from '@/database/services/WorkoutTemplateService';
import {
  exerciseDependencies,
  foodDependencies,
  foodPortionDependencies,
  mealDependencies,
  workoutTemplateDependencies,
} from '@/database/services/dataLogDependencies';
import { dataLogActions } from '@/components/modals/dataLogActions';

jest.mock('@/database/services/ChatService', () => ({ ChatService: { deleteMessage: jest.fn() } }));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { deleteExercise: jest.fn(), duplicateExercise: jest.fn() },
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { deleteFoodPortion: jest.fn(), duplicatePortion: jest.fn() },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    deleteFood: jest.fn(),
    duplicateFood: jest.fn(),
    toggleFavorite: jest.fn(),
  },
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: {
    deleteMeal: jest.fn(),
    duplicateMeal: jest.fn(),
    toggleMealFavorite: jest.fn(),
  },
}));
jest.mock('@/database/services/NutritionCheckinService', () => ({
  NutritionCheckinService: { delete: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { deleteGoal: jest.fn(), regenerateCheckins: jest.fn() },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { deleteNutritionLog: jest.fn(), duplicateNutritionLog: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { deleteMetric: jest.fn() },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { deleteWorkoutLog: jest.fn(), duplicateWorkoutLog: jest.fn() },
}));
jest.mock('@/database/services/WorkoutTemplateService', () => ({
  WorkoutTemplateService: { deleteTemplate: jest.fn(), duplicateTemplate: jest.fn() },
}));
jest.mock('@/database/services/dataLogDependencies', () => ({
  exerciseDependencies: jest.fn(),
  foodDependencies: jest.fn(),
  foodPortionDependencies: jest.fn(),
  mealDependencies: jest.fn(),
  workoutTemplateDependencies: jest.fn(),
}));

const ID = 'record-id';

const LOCALES = [
  'de-de',
  'en-us',
  'es-es',
  'fr-fr',
  'it-it',
  'nl-nl',
  'pl-pl',
  'pt-br',
  'ru-ru',
  'tr-tr',
  'zh-cn',
];

const localeJson = (locale: string, file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(__dirname, '../../../lang/locales', locale, file), 'utf8'));

const valueAt = (root: Record<string, unknown>, path: string): string => {
  const value = path
    .split('.')
    .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], root);
  return String(value);
};

describe('dataLogActions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    ['meal', 'remove', MealService.deleteMeal],
    ['nutrition_log', 'remove', NutritionService.deleteNutritionLog],
    ['food', 'remove', FoodService.deleteFood],
    ['foodPortion', 'remove', FoodPortionService.deleteFoodPortion],
    ['exercise', 'remove', ExerciseService.deleteExercise],
    ['workoutLog', 'remove', WorkoutService.deleteWorkoutLog],
    ['workoutTemplate', 'remove', WorkoutTemplateService.deleteTemplate],
    ['userMetric', 'remove', UserMetricService.deleteMetric],
    ['nutritionGoal', 'remove', NutritionGoalService.deleteGoal],
    ['nutritionCheckin', 'remove', NutritionCheckinService.delete],
    ['chatMessage', 'remove', ChatService.deleteMessage],
    ['meal', 'duplicate', MealService.duplicateMeal],
    ['nutrition_log', 'duplicate', NutritionService.duplicateNutritionLog],
    ['food', 'duplicate', FoodService.duplicateFood],
    ['foodPortion', 'duplicate', FoodPortionService.duplicatePortion],
    ['exercise', 'duplicate', ExerciseService.duplicateExercise],
    ['workoutLog', 'duplicate', WorkoutService.duplicateWorkoutLog],
    ['workoutTemplate', 'duplicate', WorkoutTemplateService.duplicateTemplate],
    ['meal', 'toggleFavorite', MealService.toggleMealFavorite],
    ['food', 'toggleFavorite', FoodService.toggleFavorite],
    ['nutritionGoal', 'regenerateCheckins', NutritionGoalService.regenerateCheckins],
  ] as const)('maps %s %s to its service call', async (variant, action, serviceCall) => {
    await dataLogActions[variant][action]?.(ID);

    expect(serviceCall).toHaveBeenCalledWith(ID);
  });

  it('composes food and portion warning messages from dependency counts', async () => {
    const t = ((key: string, options?: unknown) =>
      `${key}:${JSON.stringify(options ?? {})}`) as TFunction;
    jest.mocked(foodDependencies).mockResolvedValue({ meals: 2, logs: 3 });
    jest.mocked(foodPortionDependencies).mockResolvedValue({ foods: 1, meals: 2, logs: 3 });

    await expect(dataLogActions.food.deleteWarning?.(ID, t)).resolves.toBe(
      'food.manageFoodLibrary.deleteFoodWarning:{"usage":"food.manageFoodLibrary.usedInMeals:{\\"count\\":2}\\nfood.manageFoodLibrary.usedInLogs:{\\"count\\":3}"}'
    );
    await expect(dataLogActions.foodPortion.deleteWarning?.(ID, t)).resolves.toBe(
      'food.managePortionData.deletePortionWarning:{"usage":"food.managePortionData.usedInFoods:{\\"count\\":1}\\nfood.managePortionData.usedInMeals:{\\"count\\":2}\\nfood.managePortionData.usedInLogs:{\\"count\\":3}"}'
    );
  });

  it('uses the dependency service counts and preserves warning translations', async () => {
    const t = ((key: string, options?: unknown) =>
      `${key}:${JSON.stringify(options ?? {})}`) as TFunction;
    jest.mocked(mealDependencies).mockResolvedValue(4);
    jest.mocked(exerciseDependencies).mockResolvedValue({ templates: 5, logs: 6 });
    jest.mocked(workoutTemplateDependencies).mockResolvedValue(7);

    await expect(dataLogActions.meal.deleteWarning?.(ID, t)).resolves.toBe(
      'food.meals.manageMealData.deleteMealWarning:{"count":4}'
    );
    await expect(dataLogActions.exercise.deleteWarning?.(ID, t)).resolves.toBe(
      'exercises.manageExerciseData.deleteExerciseUsageWarning:{"usage":"exercises.manageExerciseData.usedInTemplates:{\\"count\\":5}\\nexercises.manageExerciseData.usedInLogs:{\\"count\\":6}"}'
    );
    await expect(dataLogActions.workoutTemplate.deleteWarning?.(ID, t)).resolves.toBe(
      'workouts.manageWorkoutTemplateData.deleteTemplateWarning:{"count":7}'
    );
  });

  it.each(LOCALES)('%s warnings carry the usage placeholder and count placeholders', (locale) => {
    const food = localeJson(locale, 'food.json');
    const exercises = localeJson(locale, 'exercises.json');

    expect(valueAt(food, 'food.manageFoodLibrary.deleteFoodWarning')).toContain('{{usage}}');
    expect(valueAt(food, 'food.managePortionData.deletePortionWarning')).toContain('{{usage}}');
    expect(valueAt(exercises, 'exercises.manageExerciseData.deleteExerciseUsageWarning')).toContain(
      '{{usage}}'
    );

    for (const path of [
      'manageFoodLibrary.usedInMeals',
      'manageFoodLibrary.usedInLogs',
      'managePortionData.usedInFoods',
      'managePortionData.usedInMeals',
      'managePortionData.usedInLogs',
    ]) {
      expect(valueAt(food, `food.${path}`)).toContain('{{count}}');
    }

    for (const path of ['manageExerciseData.usedInTemplates', 'manageExerciseData.usedInLogs']) {
      expect(valueAt(exercises, `exercises.${path}`)).toContain('{{count}}');
    }
  });

  it('returns no dependency warning when there are no dependents', async () => {
    const t = ((key: string) => key) as TFunction;
    jest.mocked(foodDependencies).mockResolvedValue({ meals: 0, logs: 0 });
    jest.mocked(mealDependencies).mockResolvedValue(0);

    await expect(dataLogActions.food.deleteWarning?.(ID, t)).resolves.toBeNull();
    await expect(dataLogActions.meal.deleteWarning?.(ID, t)).resolves.toBeNull();
  });
});

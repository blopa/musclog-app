import type { TFunction } from 'i18next';

import { ChatService } from '@/database/services/ChatService';
import {
  exerciseDependencies,
  foodDependencies,
  foodPortionDependencies,
  mealDependencies,
  workoutTemplateDependencies,
} from '@/database/services/dataLogDependencies';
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

import type { DataLogModalVariant } from './DataLogModal';

export type DataLogActions = {
  remove: (id: string) => Promise<unknown>;
  duplicate?: (id: string) => Promise<unknown>;
  toggleFavorite?: (id: string) => Promise<unknown>;
  regenerateCheckins?: (id: string) => Promise<unknown>;
  deleteWarning?: (id: string, t: TFunction) => Promise<string | null> | string | null;
};

const mealDeleteWarning = async (id: string, t: TFunction): Promise<string | null> => {
  const count = await mealDependencies(id);
  return count > 0 ? t('food.meals.manageMealData.deleteMealWarning', { count }) : null;
};

const foodDeleteWarning = async (id: string, t: TFunction): Promise<string | null> => {
  const { meals, logs } = await foodDependencies(id);
  if (meals === 0 && logs === 0) {
    return null;
  }

  const parts: string[] = [];
  if (meals > 0) {
    parts.push(t('food.manageFoodLibrary.usedInMeals', { count: meals }));
  }

  if (logs > 0) {
    parts.push(t('food.manageFoodLibrary.usedInLogs', { count: logs }));
  }

  return t('food.manageFoodLibrary.deleteFoodWarning', { usage: parts.join('\n') });
};

const foodPortionDeleteWarning = async (id: string, t: TFunction): Promise<string | null> => {
  const { foods, meals, logs } = await foodPortionDependencies(id);
  if (foods === 0 && meals === 0 && logs === 0) {
    return null;
  }

  const parts: string[] = [];
  if (foods > 0) {
    parts.push(t('food.managePortionData.usedInFoods', { count: foods }));
  }

  if (meals > 0) {
    parts.push(t('food.managePortionData.usedInMeals', { count: meals }));
  }

  if (logs > 0) {
    parts.push(t('food.managePortionData.usedInLogs', { count: logs }));
  }

  return t('food.managePortionData.deletePortionWarning', { usage: parts.join('\n') });
};

const exerciseDeleteWarning = async (id: string, t: TFunction): Promise<string | null> => {
  const { templates, logs } = await exerciseDependencies(id);
  if (templates === 0 && logs === 0) {
    return null;
  }

  const parts: string[] = [];
  if (templates > 0) {
    parts.push(t('exercises.manageExerciseData.usedInTemplates', { count: templates }));
  }

  if (logs > 0) {
    parts.push(t('exercises.manageExerciseData.usedInLogs', { count: logs }));
  }

  return t('exercises.manageExerciseData.deleteExerciseUsageWarning', { usage: parts.join('\n') });
};

const workoutTemplateDeleteWarning = async (id: string, t: TFunction): Promise<string | null> => {
  const count = await workoutTemplateDependencies(id);
  return count > 0
    ? t('workouts.manageWorkoutTemplateData.deleteTemplateWarning', { count })
    : null;
};

export const dataLogActions: Record<DataLogModalVariant, DataLogActions> = {
  meal: {
    remove: (id) => MealService.deleteMeal(id),
    duplicate: (id) => MealService.duplicateMeal(id),
    toggleFavorite: (id) => MealService.toggleMealFavorite(id),
    deleteWarning: mealDeleteWarning,
  },
  nutrition_log: {
    remove: (id) => NutritionService.deleteNutritionLog(id),
    duplicate: (id) => NutritionService.duplicateNutritionLog(id),
  },
  food: {
    remove: (id) => FoodService.deleteFood(id),
    duplicate: (id) => FoodService.duplicateFood(id),
    toggleFavorite: (id) => FoodService.toggleFavorite(id),
    deleteWarning: foodDeleteWarning,
  },
  foodPortion: {
    remove: (id) => FoodPortionService.deleteFoodPortion(id),
    duplicate: (id) => FoodPortionService.duplicatePortion(id),
    deleteWarning: foodPortionDeleteWarning,
  },
  exercise: {
    remove: (id) => ExerciseService.deleteExercise(id),
    duplicate: (id) => ExerciseService.duplicateExercise(id),
    deleteWarning: exerciseDeleteWarning,
  },
  workoutLog: {
    remove: (id) => WorkoutService.deleteWorkoutLog(id),
    duplicate: (id) => WorkoutService.duplicateWorkoutLog(id),
    deleteWarning: (_id, t) => t('workoutLog.manageWorkoutLogData.deleteLogWarning'),
  },
  workoutTemplate: {
    remove: (id) => WorkoutTemplateService.deleteTemplate(id),
    duplicate: (id) => WorkoutTemplateService.duplicateTemplate(id),
    deleteWarning: workoutTemplateDeleteWarning,
  },
  userMetric: {
    remove: (id) => UserMetricService.deleteMetric(id),
  },
  nutritionGoal: {
    remove: (id) => NutritionGoalService.deleteGoal(id),
    regenerateCheckins: (id) => NutritionGoalService.regenerateCheckins(id),
    deleteWarning: (_id, t) => t('goalsManagement.manageGoalData.deleteGoalWarning'),
  },
  nutritionCheckin: {
    remove: (id) => NutritionCheckinService.delete(id),
  },
  chatMessage: {
    remove: (id) => ChatService.deleteMessage(id),
  },
};

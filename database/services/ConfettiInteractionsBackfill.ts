import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  ALL_CONFETTI_ACTIVITIES,
  CONFETTI_ALL_DONE_SENTINEL,
  CONFETTI_INTERACTIONS_KEY,
  ConfettiActivity,
} from '@/context/ConfettiInteractionsContext';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { MealService } from '@/database/services/MealService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { isOnboardingCompleted } from '@/utils/onboardingService';

export class ConfettiInteractionsBackfill {
  static async run(): Promise<void> {
    const [stored, onboardingDone] = await Promise.all([
      AsyncStorage.getItem(CONFETTI_INTERACTIONS_KEY),
      isOnboardingCompleted(),
    ]);

    if (stored !== null || !onboardingDone) {
      return;
    }

    const [nutritionLogs, nutritionGoals, exerciseGoals, workoutHistory, meals] = await Promise.all(
      [
        NutritionService.getNutritionLogsPaginated(1, 0),
        NutritionGoalService.getHistory(1),
        ExerciseGoalService.getGoalHistory(1, 0),
        WorkoutService.getWorkoutHistory(undefined, 1, 0),
        MealService.getMealsPaginated(1, 0),
      ]
    );

    const done = new Set<string>([
      ConfettiActivity.ONBOARDING_COMPLETED,
      ConfettiActivity.ONBOARDING_CONFIRMED,
    ]);

    if (nutritionLogs.length > 0) {
      done.add(ConfettiActivity.FIRST_NUTRITION_LOG);
    }

    if (nutritionGoals.length > 0) {
      done.add(ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL);
    }

    if (exerciseGoals.length > 0) {
      done.add(ConfettiActivity.FIRST_FITNESS_GOAL);
    }

    if (workoutHistory.length > 0) {
      done.add(ConfettiActivity.FIRST_WORKOUT_CREATED);
    }

    if (meals.length > 0) {
      done.add(ConfettiActivity.FIRST_MEAL_CREATED);
    }

    const pending = ALL_CONFETTI_ACTIVITIES.filter((a) => !done.has(a));

    await AsyncStorage.setItem(
      CONFETTI_INTERACTIONS_KEY,
      pending.length === 0 ? CONFETTI_ALL_DONE_SENTINEL : JSON.stringify(pending)
    );
  }
}

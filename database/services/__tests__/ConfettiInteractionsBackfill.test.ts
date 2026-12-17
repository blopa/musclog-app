import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  CONFETTI_ALL_DONE_SENTINEL,
  CONFETTI_INTERACTIONS_KEY,
  ConfettiActivity,
} from '@/context/ConfettiInteractionsContext';
import { ConfettiInteractionsBackfill } from '@/database/services/ConfettiInteractionsBackfill';
import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { MealService } from '@/database/services/MealService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { isOnboardingCompleted } from '@/utils/onboardingService';

jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getGoalHistory: jest.fn() },
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { getMealsPaginated: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getHistory: jest.fn() },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getNutritionLogsPaginated: jest.fn() },
}));
jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn() },
}));
jest.mock('@/utils/onboardingService', () => ({
  isOnboardingCompleted: jest.fn(),
}));

const ONE_RECORD = [{ id: 'record' }] as never;
const NO_RECORDS = [] as never;

const setRecords = (present: {
  nutritionLogs?: boolean;
  nutritionGoals?: boolean;
  exerciseGoals?: boolean;
  workouts?: boolean;
  meals?: boolean;
}) => {
  jest
    .mocked(NutritionService.getNutritionLogsPaginated)
    .mockResolvedValue(present.nutritionLogs ? ONE_RECORD : NO_RECORDS);
  jest
    .mocked(NutritionGoalService.getHistory)
    .mockResolvedValue(present.nutritionGoals ? ONE_RECORD : NO_RECORDS);
  jest
    .mocked(ExerciseGoalService.getGoalHistory)
    .mockResolvedValue(present.exerciseGoals ? ONE_RECORD : NO_RECORDS);
  jest
    .mocked(WorkoutService.getWorkoutHistory)
    .mockResolvedValue(present.workouts ? ONE_RECORD : NO_RECORDS);
  jest
    .mocked(MealService.getMealsPaginated)
    .mockResolvedValue(present.meals ? ONE_RECORD : NO_RECORDS);
};

const storedValue = () => AsyncStorage.getItem(CONFETTI_INTERACTIONS_KEY);

describe('ConfettiInteractionsBackfill.run', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    jest.mocked(isOnboardingCompleted).mockResolvedValue(true);
    setRecords({});
  });

  it('leaves an existing key untouched and queries no service', async () => {
    const existing = JSON.stringify([ConfettiActivity.FIRST_MEAL_CREATED]);
    await AsyncStorage.setItem(CONFETTI_INTERACTIONS_KEY, existing);

    await ConfettiInteractionsBackfill.run();

    expect(await storedValue()).toBe(existing);
    expect(NutritionService.getNutritionLogsPaginated).not.toHaveBeenCalled();
    expect(NutritionGoalService.getHistory).not.toHaveBeenCalled();
    expect(ExerciseGoalService.getGoalHistory).not.toHaveBeenCalled();
    expect(WorkoutService.getWorkoutHistory).not.toHaveBeenCalled();
    expect(MealService.getMealsPaginated).not.toHaveBeenCalled();
  });

  it('writes nothing before onboarding and writes on a later run once onboarded', async () => {
    jest.mocked(isOnboardingCompleted).mockResolvedValue(false);

    await ConfettiInteractionsBackfill.run();
    expect(await storedValue()).toBeNull();

    jest.mocked(isOnboardingCompleted).mockResolvedValue(true);
    await ConfettiInteractionsBackfill.run();
    expect(await storedValue()).not.toBeNull();
  });

  it('keeps pending only the activities that have no record', async () => {
    setRecords({ nutritionLogs: true, workouts: true });

    await ConfettiInteractionsBackfill.run();

    const pending: string[] = JSON.parse((await storedValue()) as string);
    expect(pending).toEqual([
      ConfettiActivity.FIRST_MANUAL_NUTRITION_GOAL,
      ConfettiActivity.FIRST_FITNESS_GOAL,
      ConfettiActivity.FIRST_MEAL_CREATED,
    ]);
    expect(pending).not.toContain(ConfettiActivity.ONBOARDING_COMPLETED);
    expect(pending).not.toContain(ConfettiActivity.ONBOARDING_CONFIRMED);
  });

  it('writes the all-done sentinel when nothing is pending', async () => {
    setRecords({
      nutritionLogs: true,
      nutritionGoals: true,
      exerciseGoals: true,
      workouts: true,
      meals: true,
    });

    await ConfettiInteractionsBackfill.run();

    expect(await storedValue()).toBe(CONFETTI_ALL_DONE_SENTINEL);
  });
});

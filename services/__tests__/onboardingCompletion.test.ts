import AsyncStorage from '@react-native-async-storage/async-storage';

import { CURRENT_ONBOARDING_VERSION, TEMP_NUTRITION_PLAN } from '@/constants/misc';
import { NutritionCheckinService } from '@/database/services/NutritionCheckinService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { finishOnboarding } from '@/services/onboardingCompletion';
import { applyTrainingSetup } from '@/utils/applyTrainingSetup';
import type { NutritionPlan } from '@/utils/nutritionCalculator';
import { PROFILE_ROUTE } from '@/utils/onboardingRoutes';
import { setOnboardingCompleted } from '@/utils/onboardingService';
import type { TrainingSetupData } from '@/utils/onboardingTraining';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { removeItem: jest.fn() },
}));
jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { saveGoals: jest.fn() },
}));
jest.mock('@/database/services/NutritionCheckinService', () => ({
  NutritionCheckinService: { createBatch: jest.fn() },
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn() },
}));
jest.mock('@/utils/applyTrainingSetup', () => ({
  applyTrainingSetup: jest.fn(),
}));
jest.mock('@/utils/onboardingService', () => ({
  setOnboardingCompleted: jest.fn(),
}));

const mockSaveGoals = NutritionGoalService.saveGoals as jest.Mock;
const mockCreateBatch = NutritionCheckinService.createBatch as jest.Mock;
const mockGetLatestMetric = UserMetricService.getLatest as jest.Mock;
const mockApplyTrainingSetup = applyTrainingSetup as jest.Mock;
const mockSetOnboardingCompleted = setOnboardingCompleted as jest.Mock;
const mockRemoveItem = AsyncStorage.removeItem as jest.Mock;

const SAMPLE_TRAINING: TrainingSetupData = {
  location: 'gym',
  daysPerWeek: 4,
  autonomy: 'suggest',
  comingBack: { breakLength: '1to3m' },
};

const SAMPLE_PLAN: NutritionPlan = {
  bmr: 1700,
  tdee: 2400,
  targetCalories: 2100,
  minTargetCalories: 2000,
  maxTargetCalories: 2200,
  protein: 160,
  carbs: 210,
  fats: 70,
  proteinPct: 30,
  carbsPct: 40,
  fatsPct: 30,
  goalLabel: 'Lose',
  currentWeightKg: 80,
  projectedWeightKg: 76,
  projectionDays: 56,
  dailyCalorieDeficit: 300,
  dailyCalorieSurplus: 0,
  estimatedFatChangeKg: -3.5,
  estimatedLeanChangeKg: -0.5,
};

describe('finishOnboarding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetLatestMetric.mockResolvedValue(null);
    mockSaveGoals.mockResolvedValue({ id: 'goal-1' });
    mockCreateBatch.mockResolvedValue([]);
    mockApplyTrainingSetup.mockResolvedValue(undefined);
    mockSetOnboardingCompleted.mockResolvedValue(undefined);
    mockRemoveItem.mockResolvedValue(undefined);
  });

  it('on workout focus, saves no nutrition goal, applies training with workout track, and completes onboarding', async () => {
    await finishOnboarding({
      focus: 'workout',
      context: 'onboarding',
      training: SAMPLE_TRAINING,
      plan: SAMPLE_PLAN,
      mode: 'quick',
      isWeb: false,
    });

    expect(mockSaveGoals).not.toHaveBeenCalled();
    expect(mockCreateBatch).not.toHaveBeenCalled();
    expect(mockApplyTrainingSetup).toHaveBeenCalledWith(SAMPLE_TRAINING, 'workout');
    expect(mockSetOnboardingCompleted).toHaveBeenCalledWith(CURRENT_ONBOARDING_VERSION);
  });

  it('on nutrition focus, saves the nutrition goal, skips training setup even if passed, completes onboarding, and routes to health-connect/home', async () => {
    const nativeResult = await finishOnboarding({
      focus: 'nutrition',
      context: 'onboarding',
      training: SAMPLE_TRAINING,
      plan: SAMPLE_PLAN,
      eatingPhase: 'cut',
      mode: 'quick',
      isWeb: false,
    });

    expect(mockSaveGoals).toHaveBeenCalledWith(
      expect.objectContaining({
        totalCalories: SAMPLE_PLAN.targetCalories,
        protein: SAMPLE_PLAN.protein,
        carbs: SAMPLE_PLAN.carbs,
        fats: SAMPLE_PLAN.fats,
        eatingPhase: 'cut',
      })
    );
    expect(mockCreateBatch).toHaveBeenCalledWith('goal-1', expect.any(Array));
    expect(mockApplyTrainingSetup).not.toHaveBeenCalled();
    expect(mockSetOnboardingCompleted).toHaveBeenCalledWith(CURRENT_ONBOARDING_VERSION);
    expect(nativeResult.route).toBe('/app/onboarding/health-connect?nextRoute=/app');

    const webResult = await finishOnboarding({
      focus: 'nutrition',
      context: 'onboarding',
      training: null,
      plan: SAMPLE_PLAN,
      isWeb: true,
    });
    expect(webResult.route).toBe('/app');
  });

  it('on both focus, saves the goal, applies training with both track, completes onboarding, and routes to first-workout', async () => {
    const result = await finishOnboarding({
      focus: 'both',
      context: 'onboarding',
      training: SAMPLE_TRAINING,
      plan: SAMPLE_PLAN,
      mode: 'personalized',
      total: 10,
      isWeb: false,
    });

    expect(mockSaveGoals).toHaveBeenCalledTimes(1);
    expect(mockApplyTrainingSetup).toHaveBeenCalledWith(SAMPLE_TRAINING, 'both');
    expect(mockSetOnboardingCompleted).toHaveBeenCalledWith(CURRENT_ONBOARDING_VERSION);
    expect(result.route).toBe('/app/onboarding/first-workout?mode=personalized&quickTotal=10');
  });

  it('on profile context, saves the goal, cleans up TEMP_NUTRITION_PLAN, never completes onboarding or applies training, and returns PROFILE_ROUTE', async () => {
    const result = await finishOnboarding({
      focus: 'both',
      context: 'profile',
      training: SAMPLE_TRAINING,
      plan: SAMPLE_PLAN,
    });

    expect(mockSaveGoals).toHaveBeenCalledTimes(1);
    expect(mockApplyTrainingSetup).not.toHaveBeenCalled();
    expect(mockSetOnboardingCompleted).not.toHaveBeenCalled();
    expect(mockRemoveItem).toHaveBeenCalledWith(TEMP_NUTRITION_PLAN);
    expect(result.route).toBe(PROFILE_ROUTE);
  });
});

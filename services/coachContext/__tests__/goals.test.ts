import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { UserService } from '@/database/services/UserService';
import { retrieveGoals } from '@/services/coachContext/goals';
import type { RetrieveRequest } from '@/utils/coachContext/types';

const mockIntuitiveEating = { value: false };
jest.mock('@/database/services/ExerciseGoalService', () => ({
  ExerciseGoalService: { getActiveGoals: jest.fn() },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));

jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

const request: RetrieveRequest = {
  message: 'my goals',
  language: 'en-US',
  now: new Date(2026, 11, 3, 18, 0, 0),
  units: 'metric',
  date: null,
  exercise: null,
  embedding: null,
  leavesDevice: false,
};

const getCurrent = NutritionGoalService.getCurrent as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const getCurrentUser = UserService.getCurrentUser as jest.Mock;
const getActiveGoals = ExerciseGoalService.getActiveGoals as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockIntuitiveEating.value = false;
  getCurrent.mockResolvedValue({ eatingPhase: 'cut' });
  resolve.mockResolvedValue({
    totalCalories: 2400,
    protein: 180,
    carbs: 220,
    fats: 70,
    fiber: 30,
  });
  getCurrentUser.mockResolvedValue({ fitnessGoal: 'hypertrophy', weightGoal: 'lose' });
  getActiveGoals.mockResolvedValue([]);
});

describe('retrieveGoals', () => {
  it('short form has the resolved targets and goal one-liners', async () => {
    const block = await retrieveGoals(request);

    expect(block?.short).toContain(
      '- Nutrition targets per day: 2400 kcal, protein 180 g, carbs 220 g net, fat 70 g, fiber 30 g.'
    );
    expect(block?.short).toContain('- Eating phase: cut.');
    expect(block?.short).toContain('- Fitness goal: Hypertrophy (Build Muscle).');
    expect(block?.short).toContain('- Weight goal: lose.');
    expect(resolve).toHaveBeenCalledWith({ eatingPhase: 'cut' }, request.now);
  });

  it('gives no calorie targets or phase in intuitive eating mode', async () => {
    mockIntuitiveEating.value = true;

    const block = await retrieveGoals(request);

    expect(getCurrent).not.toHaveBeenCalled();
    expect(block?.short).not.toContain('Target body');
    expect(block?.short).not.toContain('deadline');
    expect(block?.short).not.toContain('kcal');
    expect(block?.short).not.toContain('Eating phase');
    expect(block?.short).toContain('- Fitness goal: Hypertrophy (Build Muscle).');
  });

  it('includes the saved body targets and calendar deadline in both forms', async () => {
    getCurrent.mockResolvedValue({
      eatingPhase: 'cut',
      targetWeight: 80,
      targetBodyFat: 17.5,
      targetDate: new Date(2027, 0, 29).getTime(),
    });

    const block = await retrieveGoals(request);

    for (const text of [block?.short, block?.long]) {
      expect(text).toContain('- Target body weight: 80 kg.');
      expect(text).toContain('- Target body fat: 17.5%.');
      expect(text).toContain('- Nutrition goal deadline: 2027-01-29.');
    }
  });

  it('does not present an unset weight target as zero or invent a date', async () => {
    getCurrent.mockResolvedValue({ eatingPhase: 'cut', targetWeight: 0, targetBodyFat: 18 });

    const block = await retrieveGoals(request);

    expect(block?.short).not.toContain('Target body weight');
    expect(block?.short).toContain('- Target body fat: 18%.');
    expect(block?.short).not.toContain('deadline');
  });

  it('long form adds 1RM and consistency goals from the active goals', async () => {
    getActiveGoals.mockResolvedValue([
      {
        goalType: '1rm',
        exerciseNameSnapshot: 'Bench Press',
        targetWeight: 100,
        targetDate: '2027-03-01',
      },
      { goalType: 'consistency', exerciseNameSnapshot: null, targetSessionsPerWeek: 3 },
      { goalType: 'steps_per_day', exerciseNameSnapshot: null, targetSessionsPerWeek: null },
    ]);

    const block = await retrieveGoals(request);

    expect(block?.long).toContain('- 1RM goal: Bench Press, to 100 kg, by 2027-03-01.');
    expect(block?.long).toContain('- Consistency goal: 3 sessions per week.');
    expect(block?.short).not.toContain('1RM goal');
  });

  it('keeps the other goals when one read fails', async () => {
    getCurrent.mockResolvedValue({ eatingPhase: 'cut', targetWeight: 80 });
    resolve.mockRejectedValue(new Error('no goal data'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    const block = await retrieveGoals(request);

    expect(block?.short).toContain('- Fitness goal: Hypertrophy (Build Muscle).');
    expect(block?.short).not.toContain('kcal');
    expect(block?.short).toContain('- Target body weight: 80 kg.');
    warn.mockRestore();
  });
});

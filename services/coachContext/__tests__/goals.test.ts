import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { assembleCoachContext, type AssembleDeps } from '@/services/coachContext/assemble';
import { retrieveBody } from '@/services/coachContext/body';
import { retrieveGoals } from '@/services/coachContext/goals';
import type { RetrieveRequest } from '@/utils/coachContext/types';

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
  SettingsService: { getIntuitiveEatingMode: jest.fn(), getUnits: jest.fn() },
}));

jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn(), getLatestOnOrBefore: jest.fn() },
}));

jest.mock('@/services/coachContext/exerciseResolver', () => ({ resolveExercise: jest.fn() }));
jest.mock('@/services/coachContext/registry', () => ({ COACH_RETRIEVERS: {} }));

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

const getIntuitive = SettingsService.getIntuitiveEatingMode as jest.Mock;
const getCurrent = NutritionGoalService.getCurrent as jest.Mock;
const resolve = NutritionTargetService.resolve as jest.Mock;
const getCurrentUser = UserService.getCurrentUser as jest.Mock;
const getActiveGoals = ExerciseGoalService.getActiveGoals as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  getIntuitive.mockResolvedValue(false);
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
    expect(block?.short).toContain('- Fitness goal: hypertrophy.');
    expect(block?.short).toContain('- Weight goal: lose.');
    expect(resolve).toHaveBeenCalledWith({ eatingPhase: 'cut' }, request.now);
  });

  it('gives no calorie targets or phase in intuitive eating mode', async () => {
    getIntuitive.mockResolvedValue(true);

    const block = await retrieveGoals(request);

    expect(getCurrent).not.toHaveBeenCalled();
    expect(block?.short).not.toContain('Target body');
    expect(block?.short).not.toContain('deadline');
    expect(block?.short).not.toContain('kcal');
    expect(block?.short).not.toContain('Eating phase');
    expect(block?.short).toContain('- Fitness goal: hypertrophy.');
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

  it('assembles the current weight, trend and saved goal for a pace question', async () => {
    const now = new Date(2026, 11, 4, 12);
    const earlier = new Date(2026, 10, 6, 12);
    const metric = (date: Date, value: number) => ({
      id: String(date.getTime()),
      date: date.getTime(),
      getDecrypted: async () => ({ value, unit: 'kg' }),
    });
    (SettingsService.getUnits as jest.Mock).mockResolvedValue('metric');
    (UserMetricService.getLatest as jest.Mock).mockImplementation(async (type: string) =>
      type === 'weight' ? metric(now, 84) : null
    );
    (UserMetricService.getLatestOnOrBefore as jest.Mock).mockResolvedValue(metric(earlier, 86));
    getCurrent.mockResolvedValue({
      eatingPhase: 'cut',
      targetWeight: 80,
      targetDate: new Date(2027, 0, 29).getTime(),
    });

    const context = await assembleCoachContext(
      {
        decision: { kind: 'routed', labels: ['body', 'goals'] },
        message: 'Am I on pace for my weight goal?',
        language: request.language,
        units: request.units,
        now,
        budgetChars: 2000,
        leavesDevice: false,
      },
      {
        retrievers: { body: retrieveBody, goals: retrieveGoals } as AssembleDeps['retrievers'],
        parseDate: () => null,
        resolveExercise: async () => null,
      }
    );

    expect(context).toMatchObject({ kind: 'routed', labels: ['body', 'goals'], dropped: [] });
    expect(context.kind === 'routed' && context.text).toContain('- Latest weight: 84 kg');
    expect(context.kind === 'routed' && context.text).toContain(
      '- Weight: down 2 kg over the last 28 days.'
    );
    expect(context.kind === 'routed' && context.text).toContain('- Target body weight: 80 kg.');
    expect(context.kind === 'routed' && context.text).toContain(
      '- Nutrition goal deadline: 2027-01-29.'
    );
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

    expect(block?.short).toContain('- Fitness goal: hypertrophy.');
    expect(block?.short).not.toContain('kcal');
    expect(block?.short).toContain('- Target body weight: 80 kg.');
    warn.mockRestore();
  });
});

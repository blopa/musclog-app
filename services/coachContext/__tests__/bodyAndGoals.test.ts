import { ExerciseGoalService } from '@/database/services/ExerciseGoalService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { assembleCoachContext, type AssembleDeps } from '@/services/coachContext/assemble';
import { retrieveBody } from '@/services/coachContext/body';
import { retrieveGoals } from '@/services/coachContext/goals';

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
    getUnits: jest.fn(),
  },
}));

jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getLatest: jest.fn(), getLatestOnOrBefore: jest.fn() },
}));

jest.mock('@/services/coachContext/exerciseResolver', () => ({ resolveExercise: jest.fn() }));
jest.mock('@/services/coachContext/registry', () => ({ COACH_RETRIEVERS: {} }));

const NOW = new Date(2026, 11, 4, 12);
const FOUR_WEEKS_AGO = new Date(2026, 10, 6, 12);

const metric = (date: Date, value: number) => ({
  id: String(date.getTime()),
  date: date.getTime(),
  getDecrypted: async () => ({ value, unit: 'kg' }),
});

beforeEach(() => {
  jest.clearAllMocks();
  mockIntuitiveEating.value = false;
  (SettingsService.getUnits as jest.Mock).mockResolvedValue('metric');
  (NutritionTargetService.resolve as jest.Mock).mockResolvedValue({
    totalCalories: 2400,
    protein: 180,
    carbs: 220,
    fats: 70,
    fiber: 30,
  });
  (UserService.getCurrentUser as jest.Mock).mockResolvedValue({
    fitnessGoal: 'hypertrophy',
    weightGoal: 'lose',
  });
  (ExerciseGoalService.getActiveGoals as jest.Mock).mockResolvedValue([]);
});

describe('body and goals together', () => {
  it('assembles the current weight, trend and saved goal for a pace question', async () => {
    (UserMetricService.getLatest as jest.Mock).mockImplementation(async (type: string) =>
      type === 'weight' ? metric(NOW, 84) : null
    );
    (UserMetricService.getLatestOnOrBefore as jest.Mock).mockResolvedValue(
      metric(FOUR_WEEKS_AGO, 86)
    );
    (NutritionGoalService.getCurrent as jest.Mock).mockResolvedValue({
      eatingPhase: 'cut',
      targetWeight: 80,
      targetDate: new Date(2027, 0, 29).getTime(),
    });

    const context = await assembleCoachContext(
      {
        decision: { kind: 'routed', labels: ['body', 'goals'] },
        message: 'Am I on pace for my weight goal?',
        language: 'en-US',
        units: 'metric',
        now: NOW,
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
    const text = context.kind === 'routed' ? context.text : '';
    expect(text).toContain('- Latest weight: 84 kg');
    expect(text).toContain('- Weight: down 2 kg over the last 28 days.');
    expect(text).toContain('- Target body weight: 80 kg.');
    expect(text).toContain('- Nutrition goal deadline: 2027-01-29.');
  });
});

import { subDays } from 'date-fns';
import fs from 'fs';
import path from 'path';

import { withFastedZeroDays } from '@/database/nutritionDayCoverage';
import { AiCustomPromptService } from '@/database/services/AiCustomPromptService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { WorkoutService } from '@/database/services/WorkoutService';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { getActiveCoachPersona } from '@/services/coachPersona';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { handleError } from '@/utils/handleError';
import { coachRules } from '@/utils/rules/coach';

import { getDiaryCritiquePrompt, getPeriodReviewPrompt } from '@/services/coachReviewPrompts';
import {
  getBaseSystemPrompt,
  getChatReplyRules,
  getNutritionInsightsPrompt,
  getPersonaSystemPrompt,
  getRecentWorkoutInsightsPromptByLogId,
} from '../prompts';
import { providerPolicyFor } from '../providerPolicy';

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database/nutritionDayCoverage', () => ({
  withFastedZeroDays: jest.fn(),
}));

jest.mock('@/database/services/AiCustomPromptService', () => ({
  AiCustomPromptService: { getActivePrompts: jest.fn(), getMemoriesForPrompt: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { get: jest.fn(), getIntuitiveEatingMode: jest.fn(), getUnits: jest.fn() },
}));

jest.mock('@/database/services/UserService', () => ({
  UserService: { getCurrentUser: jest.fn() },
}));

jest.mock('@/database/services/NutritionGoalService', () => ({
  NutritionGoalService: { getCurrent: jest.fn() },
}));

jest.mock('@/database/services/NutritionTargetService', () => ({
  NutritionTargetService: { resolve: jest.fn() },
}));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { getNutritionLogsForDateRange: jest.fn() },
}));

jest.mock('@/database/services/WorkoutService', () => ({
  WorkoutService: { getWorkoutHistory: jest.fn(), getWorkoutWithDetails: jest.fn() },
}));

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getMetricsHistory: jest.fn(), getLatest: jest.fn() },
}));

async function diaryPrompt(...args: Parameters<typeof getDiaryCritiquePrompt>) {
  return (await getDiaryCritiquePrompt(...args)).prompt;
}

async function periodReviewPrompt(
  startDate: string,
  endDate: string,
  areas: { training: boolean; nutrition: boolean }
) {
  return getPeriodReviewPrompt(startDate, endDate, areas, 'en-US', {
    policy: providerPolicyFor({ provider: 'openai' }),
  });
}

const mockPrompts = AiCustomPromptService.getActivePrompts as jest.Mock;
const mockMemories = AiCustomPromptService.getMemoriesForPrompt as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockPrompts.mockImplementation(async () => [{ content: 'USER-CUSTOM-PROMPT' }]);
  mockMemories.mockResolvedValue([{ content: 'USER-MEMORY', createdAt: Date.now() }]);
  SettingsService.get = settingsGetMock({ coachPersona: 'loggy' });
  jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
  jest.mocked(SettingsService.getUnits).mockResolvedValue('metric');
  jest.mocked(UserService.getCurrentUser).mockResolvedValue(null);
  jest.mocked(NutritionGoalService.getCurrent).mockResolvedValue(null);
  jest.mocked(NutritionTargetService.resolve).mockResolvedValue(null);
  jest.mocked(NutritionService.getNutritionLogsForDateRange).mockResolvedValue([]);
  jest.mocked(WorkoutService.getWorkoutHistory).mockResolvedValue([]);
  jest.mocked(UserMetricService.getMetricsHistory).mockResolvedValue([]);
  jest
    .mocked(withFastedZeroDays)
    .mockImplementation(async (days) => ({ days, fastedDaysEnabled: false }));
  jest.mocked(UserMetricService.getMetricsHistory).mockResolvedValue([]);
  jest.mocked(UserMetricService.getLatest).mockResolvedValue(null);
});

describe('getBaseSystemPrompt', () => {
  it('is name-neutral and has no persona section when no persona is passed', async () => {
    const prompt = await getBaseSystemPrompt('en-US', 'general', 'gemini');

    expect(prompt).not.toContain('Loggy');
    expect(prompt).not.toContain('Persona:');
    expect(prompt).not.toContain('remember_me');
    expect(prompt).not.toContain('msg4User');
  });

  it('keeps the chat reply format, timestamps and memory rule in the chat-only block', () => {
    const rules = getChatReplyRules();

    expect(rules).toContain('msg4User');
    expect(rules).toContain('remember_me');
    expect(rules).toContain('timestamp');
    expect(rules).toContain('Never write such a timestamp yourself');
  });

  it('keeps the established tone for a prompt that carries no persona', async () => {
    const plain = await getBaseSystemPrompt('en-US', 'general', 'gemini');
    const persona = await getActiveCoachPersona('gemini');
    const voiced = await getBaseSystemPrompt('en-US', 'general', 'gemini', persona);

    expect(plain).toContain('1. TONE: Warm, direct and human, like a coach who knows them');
    expect(voiced).toContain('1. TONE: Clear, practical');
    expect(voiced).toContain('The persona section below sets the exact voice');
  });

  it('places the persona after the locked rules and before custom prompts and memories', async () => {
    const persona = await getActiveCoachPersona('gemini');
    const prompt = await getBaseSystemPrompt('en-US', 'general', 'gemini', persona);

    const rules = prompt.indexOf('How to talk');
    const personaAt = prompt.indexOf('Persona: your name is Loggy');
    const custom = prompt.indexOf('USER-CUSTOM-PROMPT');
    const memory = prompt.indexOf('USER-MEMORY');

    expect(rules).toBeGreaterThan(-1);
    expect(personaAt).toBeGreaterThan(rules);
    expect(custom).toBeGreaterThan(personaAt);
    expect(memory).toBeGreaterThan(custom);
  });
});

describe('getPersonaSystemPrompt', () => {
  it('speaks as the coach stored in the settings', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'sherlock' });

    const prompt = await getPersonaSystemPrompt('en-US', 'nutrition', 'gemini');

    expect(prompt).toContain('Persona: your name is Sherlock Holmes');
    expect(prompt).toContain('USER-MEMORY');
  });

  it('gives on-device AI Loggy and no injected memories, like the chat prompt', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'dracula' });

    const prompt = await getPersonaSystemPrompt('en-US', 'nutrition', 'on-device');

    expect(prompt).toContain('Persona: your name is Loggy');
    expect(prompt).not.toContain('USER-MEMORY');
  });

  it('asks for no calorie or macro figures only in intuitive mode', async () => {
    const rule = 'calorie and macro numbers hidden';

    expect(await getPersonaSystemPrompt('en-US', 'nutrition', 'openai')).not.toContain(rule);

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);

    expect(await getPersonaSystemPrompt('en-US', 'nutrition', 'openai')).toContain(rule);
  });

  it('matches what getActiveCoachPersona resolves for the same provider', async () => {
    SettingsService.get = settingsGetMock({ coachPersona: 'cthulhu' });

    const persona = await getActiveCoachPersona('openai');

    expect(await getPersonaSystemPrompt('en-US', undefined, 'openai')).toBe(
      await getBaseSystemPrompt('en-US', undefined, 'openai', persona)
    );
  });
});

describe('which prompts carry a persona', () => {
  const source = ['../prompts.ts', '../../services/coachReviewPrompts.ts']
    .map((file) => fs.readFileSync(path.join(__dirname, file), 'utf8'))
    .join('\n');
  const bodyOf = (name: string) => {
    const start = source.indexOf(`export const ${name} = async (`);
    const next = source.indexOf('\nexport const ', start + 1);

    return source.slice(start, next === -1 ? undefined : next);
  };

  it.each([
    'getChatMessagePromptContent',
    'getNutritionInsightsPrompt',
    'getRecentWorkoutsInsightsPrompt',
    'getWorkoutInsightsPrompt',
    'getRecentWorkoutInsightsPrompt',
    'getWorkoutVolumeInsightsPrompt',
    'getDiaryCritiquePrompt',
    'getPeriodReviewPrompt',
  ])('%s speaks in the persona`s voice', (name) => {
    expect(bodyOf(name)).toMatch(/getPersonaSystemPrompt\(|getActiveCoachPersona\(/);
  });

  it.each([
    'createWorkoutPlanPrompt',
    'getCalculateNextWorkoutVolumePrompt',
    'getParsePastWorkoutsPrompt',
    'getRetrospectiveNutritionPrompt',
    'getGenerateMealPlanPrompt',
  ])('%s stays neutral: its output is structured data', (name) => {
    expect(bodyOf(name)).not.toMatch(/persona/i);
  });

  it('getMealObservationPrompt stays neutral: its output is structured data', () => {
    const passSource = fs.readFileSync(path.join(__dirname, '../mealPassPrompts.ts'), 'utf8');
    const start = passSource.indexOf('export const getMealObservationPrompt = (');
    const next = passSource.indexOf('\nexport const ', start + 1);

    expect(start).toBeGreaterThan(-1);
    expect(passSource.slice(start, next === -1 ? undefined : next)).not.toMatch(/persona/i);
  });
});

describe('intuitive eating mode in nutrition insight prompts', () => {
  it('omits raw calorie and macro aggregates from getNutritionInsightsPrompt when intuitive mode is enabled', async () => {
    jest.mocked(NutritionService.getNutritionLogsForDateRange).mockResolvedValue([
      {
        date: new Date(2026, 10, 10, 12, 0).getTime(),
        type: 'lunch',
        getDisplayName: jest.fn().mockResolvedValue('Salmon rice bowl'),
        getNutrients: jest
          .fn()
          .mockResolvedValue({ calories: 4137, protein: 211, carbs: 53, fat: 67 }),
      } as never,
    ]);

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
    const standard = await getNutritionInsightsPrompt('2026-11-09', '2026-11-10', 'en-US');
    expect(standard).toContain('Daily nutrition aggregates:');
    expect(standard).toContain('4137');
    expect(standard).toContain('211');
    expect(standard).toContain('enough protein');

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);
    const intuitive = await getNutritionInsightsPrompt('2026-11-09', '2026-11-10', 'en-US');
    expect(intuitive).toContain('calorie and macro numbers hidden');
    expect(intuitive).toContain('Daily logged meals:');
    expect(intuitive).toContain('Salmon rice bowl');
    expect(intuitive).toContain('qualitative insights');
    expect(intuitive).not.toContain('Daily nutrition aggregates:');
    expect(intuitive).not.toContain('4137');
    expect(intuitive).not.toContain('211');
    expect(intuitive).not.toContain('enough protein');
    expect(intuitive).not.toContain('too many calories');
  });
});

describe('diary critique and period review prompts', () => {
  const lunch = (name: string, extra: { type?: string; groupId?: string } = {}) => ({
    type: 'lunch',
    ...extra,
    getDisplayName: jest.fn().mockResolvedValue(name),
    getGramWeight: jest.fn().mockResolvedValue(200),
    getNutrients: jest.fn().mockResolvedValue({
      calories: 520,
      protein: 40,
      carbs: 50,
      fat: 14,
      fiber: 6,
    }),
  });

  it('lists the logged foods and the day totals in normal mode', async () => {
    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([lunch('Salmon rice bowl')] as never);

    const prompt = await diaryPrompt('2026-11-10', undefined, 'en-US');

    expect(prompt).toContain('Salmon rice bowl');
    expect(prompt).toContain('kcal');
    expect(prompt).toContain('Day totals:');
  });

  it('gives no calorie or macro figures in intuitive eating mode', async () => {
    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([lunch('Salmon rice bowl')] as never);

    const prompt = await diaryPrompt('2026-11-10', undefined, 'en-US');

    expect(prompt).toContain('Salmon rice bowl');
    expect(prompt).not.toMatch(/Day totals|\(\d+ kcal\)|Protein \d|Net carbs \d/);
  });

  it('compares a meal in net carbs, the way the carbs target counts them', async () => {
    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
    jest.mocked(NutritionGoalService.getCurrent).mockResolvedValue({
      eatingPhase: 'maintenance',
      totalCalories: 2450,
      protein: 165,
      carbs: 260,
      fats: 75,
    } as never);
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([lunch('Salmon rice bowl')] as never);

    const prompt = await diaryPrompt('2026-11-10', { mealType: 'lunch' }, 'en-US');

    expect(prompt).toContain('Daily targets: Calories 2450 kcal');
    expect(prompt).toContain('Net carbs 260g');
    expect(prompt).toContain('Meal totals: Calories 520 kcal | Protein 40g | Net carbs 44g');
    expect(prompt).not.toContain('Net carbs 50g');
    expect(prompt).not.toContain('Day totals:');
  });

  it('reports the meal or the whole day it read, after the profile', async () => {
    const whole = await getDiaryCritiquePrompt('2026-11-10', undefined, 'en-US');
    const meal = await getDiaryCritiquePrompt('2026-11-10', { mealType: 'lunch' }, 'en-US');

    expect(whole.sources).toEqual([
      { kind: 'profile' },
      { kind: 'foodDay', day: '2026-11-10', itemized: true },
    ]);
    expect(meal.sources).toEqual([{ kind: 'profile' }, { kind: 'meal' }]);
  });

  it('keeps a meal critique to that meal, and a group to its own foods', async () => {
    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([
        lunch('Burrito beans', { groupId: 'burrito' }),
        lunch('Apple'),
        lunch('Porridge', { type: 'breakfast' }),
      ] as never);

    const meal = await diaryPrompt('2026-11-10', { mealType: 'lunch' }, 'en-US');
    const group = await diaryPrompt(
      '2026-11-10',
      { mealType: 'lunch', groupId: 'burrito' },
      'en-US'
    );

    expect(meal).toContain('- Burrito beans (200g, 520 kcal)');
    expect(meal).toContain('Apple');
    expect(meal).not.toContain('Porridge');
    expect(group).toContain('Burrito beans');
    expect(group).not.toContain('Apple');
  });

  it('keeps the weights and drops the figures of a meal in intuitive eating mode', async () => {
    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([lunch('Salmon rice bowl')] as never);

    const prompt = await diaryPrompt('2026-11-10', { mealType: 'lunch' }, 'en-US');

    expect(prompt).toContain('- Salmon rice bowl (200g)');
    expect(prompt.slice(prompt.indexOf('Logged food:'))).not.toMatch(
      /Meal totals|kcal|Protein \d|Net carbs \d/
    );
    expect(prompt).not.toContain('Daily targets:');
  });

  it('gives the period review the calorie and protein targets unless eating is intuitive', async () => {
    jest.mocked(NutritionGoalService.getCurrent).mockResolvedValue({
      eatingPhase: 'maintenance',
      totalCalories: 2450,
      protein: 165,
      carbs: 260,
      fats: 75,
    } as never);
    const areas = { training: false, nutrition: true };

    const standard = (await periodReviewPrompt('2026-11-01', '2026-11-07', areas)).prompt;
    expect(standard).toContain('Current daily targets: Calories 2450 kcal | Protein 165g');

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);
    const intuitive = (await periodReviewPrompt('2026-11-01', '2026-11-07', areas)).prompt;
    expect(intuitive).not.toContain('Current daily targets:');
  });

  it('leaves out the workouts block when training is not in the review', async () => {
    const prompt = (
      await periodReviewPrompt('2026-11-01', '2026-11-07', {
        training: false,
        nutrition: true,
      })
    ).prompt;

    expect(prompt).not.toContain('Workouts (');
    expect(prompt).toContain('Daily nutrition aggregates:');
  });

  it('leaves out the nutrition blocks when nutrition is not in the review', async () => {
    const prompt = (
      await periodReviewPrompt('2026-11-01', '2026-11-07', {
        training: true,
        nutrition: false,
      })
    ).prompt;

    expect(prompt).toContain('Workouts (');
    expect(prompt).not.toContain('Daily nutrition aggregates:');
    expect(prompt).not.toContain('Weight and fat percentage metrics:');
  });

  it('says only the later days are included when a range is clamped', async () => {
    const prompt = (
      await periodReviewPrompt('2025-01-01', '2026-04-10', {
        training: false,
        nutrition: true,
      })
    ).prompt;

    expect(prompt).toContain('only the days from 2026-01-11 are included');
  });

  it('says nothing about clamping a range inside the window', async () => {
    const prompt = (
      await periodReviewPrompt('2026-04-04', '2026-04-10', {
        training: false,
        nutrition: true,
      })
    ).prompt;

    expect(prompt).not.toContain('longer period');
  });

  it('lists the newest workouts only and says where the list stops', async () => {
    const { maxWorkouts } = coachRules.periodReview;
    jest.mocked(WorkoutService.getWorkoutHistory).mockResolvedValue(
      Array.from({ length: maxWorkouts + 1 }, (_, index) => ({
        id: `log-${index}`,
        startedAt: subDays(new Date(2026, 3, 28, 12), index).getTime(),
      })) as never
    );
    const areas = { training: true, nutrition: false };
    const oldest = formatLocalCalendarDayIso(subDays(new Date(2026, 3, 28), maxWorkouts - 1));

    const prompt = (await periodReviewPrompt('2026-02-01', '2026-04-28', areas)).prompt;

    expect(prompt).toContain(`most recent, back to ${oldest}; there are earlier workouts`);
  });

  it('keeps a day logged in another timezone on its own day and marks a fasted one', async () => {
    jest
      .mocked(NutritionService.getNutritionLogsForDateRange)
      .mockResolvedValue([
        { ...lunch('Soup'), date: Date.UTC(2026, 3, 2, 23, 30), timezone: '+02:00' },
      ] as never);
    jest.mocked(withFastedZeroDays).mockImplementation(async (days) => ({
      days: [...days, { date: Date.UTC(2026, 3, 4), fasted: true } as never],
      fastedDaysEnabled: true,
    }));

    const prompt = (
      await periodReviewPrompt('2026-04-01', '2026-04-07', { training: false, nutrition: true })
    ).prompt;

    expect(prompt).toContain('"date": "2026-04-03"');
    expect(prompt).toContain('"netCarbs": 44');
    expect(prompt).toMatch(/"date": "2026-04-04",\s+"fasted": true/);
  });
});

describe('what the period review says it read', () => {
  const day = (index: number) => subDays(new Date(2026, 3, 28, 12), index);
  const history = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      id: `log-${index}`,
      startedAt: day(index).getTime(),
    })) as never;
  const details = (workoutName: string) =>
    ({
      workoutLog: { workoutName, startedAt: day(0).getTime() },
      sets: [],
      exercises: [],
    }) as never;

  it('reports workouts from the oldest one listed when the list is capped', async () => {
    const { maxWorkouts } = coachRules.periodReview;
    jest.mocked(WorkoutService.getWorkoutHistory).mockResolvedValue(history(maxWorkouts + 1));
    jest.mocked(WorkoutService.getWorkoutWithDetails).mockResolvedValue(details('Push'));

    const { sources } = await periodReviewPrompt('2026-02-01', '2026-04-28', {
      training: true,
      nutrition: true,
    });

    expect(WorkoutService.getWorkoutHistory).toHaveBeenCalledWith(
      expect.any(Object),
      maxWorkouts + 1
    );
    expect(sources).toEqual([
      { kind: 'profile' },
      {
        kind: 'workoutDays',
        from: formatLocalCalendarDayIso(day(maxWorkouts - 1)),
        to: '2026-04-28',
      },
      { kind: 'foodDays', from: '2026-02-01', to: '2026-04-28', days: null },
      { kind: 'body' },
    ]);
  });

  it('reports nothing for an area that was turned off', async () => {
    const { sources } = await periodReviewPrompt('2026-04-01', '2026-04-10', {
      training: false,
      nutrition: true,
    });

    expect(sources).toEqual([
      { kind: 'profile' },
      { kind: 'foodDays', from: '2026-04-01', to: '2026-04-10', days: null },
      { kind: 'body' },
    ]);
  });

  it('reports the shortened range an on-device model reviews', async () => {
    const { sources } = await getPeriodReviewPrompt(
      '2026-04-01',
      '2026-04-28',
      { training: false, nutrition: true },
      'en-US',
      { policy: providerPolicyFor({ provider: 'on-device', engine: 'gguf' }) }
    );

    expect(sources[1]).toEqual({
      kind: 'foodDays',
      from: '2026-04-22',
      to: '2026-04-28',
      days: null,
    });
  });

  it('skips a workout that cannot be read and keeps the others', async () => {
    jest.mocked(WorkoutService.getWorkoutHistory).mockResolvedValue(history(2));
    jest
      .mocked(WorkoutService.getWorkoutWithDetails)
      .mockRejectedValueOnce(new Error('broken row'))
      .mockResolvedValue(details('Legs'));

    const { prompt } = await periodReviewPrompt('2026-04-01', '2026-04-28', {
      training: true,
      nutrition: false,
    });

    expect(prompt.match(/"title":"Legs"/g)).toHaveLength(1);
    expect(handleError).toHaveBeenCalledWith(expect.any(Error), 'workoutSummaryJson', {
      showSnackbar: false,
    });
  });

  it.each([
    ['workout history', () => jest.mocked(WorkoutService.getWorkoutHistory)],
    ['food log', () => jest.mocked(NutritionService.getNutritionLogsForDateRange)],
    ['body metrics', () => jest.mocked(UserMetricService.getMetricsHistory)],
  ])('fails instead of reading an unreadable %s as an empty period', async (_, read) => {
    read().mockRejectedValue(new Error('database closed'));

    await expect(
      periodReviewPrompt('2026-04-01', '2026-04-28', { training: true, nutrition: true })
    ).rejects.toThrow('database closed');
  });
});

describe('numbers sent to the AI', () => {
  it('leaves reps in reserve out of a set that was never rated', async () => {
    const set = { exerciseId: 'bench', reps: 8, weight: 100, completionStatus: 'performed' };
    jest.mocked(WorkoutService.getWorkoutWithDetails).mockResolvedValue({
      workoutLog: { workoutName: 'Push', startedAt: new Date(2026, 10, 10, 12).getTime() },
      sets: [
        { ...set, repsInReserve: 0, rirRecorded: false },
        { ...set, repsInReserve: 0, rirRecorded: true },
        { ...set, repsInReserve: 2 },
      ],
      exercises: [{ id: 'bench', name: 'Bench Press' }],
    } as never);

    const prompt = await getRecentWorkoutInsightsPromptByLogId('log', 'en-US');
    const json = prompt.split('\n').find((line) => line.startsWith('{"title"'));
    const { sets } = JSON.parse(json as string).exercises[0];

    expect(sets[0]).not.toHaveProperty('repsInReserve');
    expect(sets[1].repsInReserve).toBe(0);
    expect(sets[2].repsInReserve).toBe(2);
  });

  it.each([
    ['metric', 'weightKg', 80],
    ['imperial', 'weightLbs', 176.4],
  ] as const)('sends weigh-ins with their unit in %s', async (units, key, value) => {
    jest.mocked(SettingsService.getUnits).mockResolvedValue(units);
    jest.mocked(UserMetricService.getMetricsHistory).mockImplementation(async (type) =>
      type === 'weight'
        ? [
            {
              date: new Date(2026, 10, 10).getTime(),
              getDecrypted: async () => ({ value: 80, unit: 'kg' }),
            } as never,
          ]
        : []
    );

    const prompt = await getNutritionInsightsPrompt('2026-11-09', '2026-11-10', 'en-US');

    expect(prompt).toContain(`"${key}": ${value}`);
  });
});

import type { TFunction } from 'i18next';

import { NutritionService } from '@/database/services/NutritionService';
import {
  runMealPlanIntention,
  runTrackMealIntention,
  runWorkoutPlanIntention,
} from '@/hooks/chatIntentionRunners';
import { resolveMealPlanMacroTargets } from '@/services/mealPlanTargets';
import type { CoachAIConfig, ChatHistoryEntry } from '@/utils/coachAI';
import { generateMealPlan, generateWorkoutPlan } from '@/utils/coachFeatures';
import { trackMeal } from '@/utils/coachMealEstimate';
import { saveBase64ImageToFile } from '@/utils/file';
import { handleError } from '@/utils/handleError';
import {
  MEAL_ESTIMATE_PROGRESS_KEYS,
  mealEstimateProgressLine,
} from '@/utils/mealEstimateProgress';
import { prepareMealPlan } from '@/utils/nutritionAI';
import { setPromptLanguage } from '@/utils/promptLanguage';
import { prepareWorkoutPlan } from '@/utils/workoutAI';

const mockIntuitiveEating = { value: false };
jest.mock('@/utils/coachFeatures', () => ({
  generateMealPlan: jest.fn(),
  generateWorkoutPlan: jest.fn(),
}));

jest.mock('@/utils/coachMealEstimate', () => ({ trackMeal: jest.fn() }));

jest.mock('@/utils/nutritionAI', () => ({
  prepareMealPlan: jest.fn(),
  summarizeMealPlanMeal: (id: string, meal: { name: string }) => ({ id, name: meal.name }),
}));

jest.mock('@/utils/workoutAI', () => ({ prepareWorkoutPlan: jest.fn() }));

jest.mock('@/utils/file', () => ({ saveBase64ImageToFile: jest.fn() }));

jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { normalizeAiMealIngredients: jest.fn() },
}));

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string; defaultValue: unknown }) =>
      setting.type === 'intuitive_eating_mode' ? mockIntuitiveEating.value : setting.defaultValue
    ),
  },
}));

jest.mock('@/services/mealPlanTargets', () => ({ resolveMealPlanMacroTargets: jest.fn() }));

const mockGenerateMealPlan = generateMealPlan as jest.Mock;
const mockGenerateWorkoutPlan = generateWorkoutPlan as jest.Mock;
const mockTrackMeal = trackMeal as jest.Mock;
const mockPrepareMealPlan = prepareMealPlan as jest.Mock;
const mockPrepareWorkoutPlan = prepareWorkoutPlan as jest.Mock;
const mockSaveImage = saveBase64ImageToFile as jest.Mock;
const mockNormalize = NutritionService.normalizeAiMealIngredients as jest.Mock;
const mockResolveTargets = resolveMealPlanMacroTargets as jest.Mock;
const mockHandleError = handleError as jest.Mock;

const aiConfig = { provider: 'openai', apiKey: 'key' } as unknown as CoachAIConfig;
const conversation: ChatHistoryEntry[] = [{ role: 'user', content: 'plan my meals' } as never];

const t = ((key: string, options?: unknown) =>
  `${key}:${JSON.stringify(options)}`) as unknown as TFunction;

const ingredient = (name: string, kcal: number) => ({
  name,
  kcal,
  carbs: 10,
  fat: 2,
  protein: 5,
  grams: 100,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockIntuitiveEating.value = false;
  setPromptLanguage('de-DE');
});

describe('runMealPlanIntention', () => {
  it('fails without preparing when generation returns nothing', async () => {
    mockGenerateMealPlan.mockResolvedValue(null);

    const result = await runMealPlanIntention(aiConfig, conversation, 'nutrition', t);

    expect(result).toEqual({ ok: false, failure: 'mealPlan' });
    expect(mockPrepareMealPlan).not.toHaveBeenCalled();
  });

  it('suggests the plan as an unsaved draft', async () => {
    const plan = { meals: [{ name: 'Oats' }] };
    const targets = { calories: 2400, protein: 160, carbs: 250, fat: 70, fiber: 34 };
    mockGenerateMealPlan.mockResolvedValue(plan);
    mockResolveTargets.mockResolvedValue(targets);
    const draft = {
      description: 'high protein',
      meals: [
        { name: 'Oats (Day 1)', description: '', ingredients: [] },
        { name: 'Rice (Day 1)', description: '', ingredients: [] },
      ],
    };
    mockPrepareMealPlan.mockResolvedValue(draft);

    const result = await runMealPlanIntention(aiConfig, conversation, 'exercise', t);

    expect(mockGenerateMealPlan).toHaveBeenCalledWith(aiConfig, conversation, targets, 'exercise');
    expect(mockPrepareMealPlan).toHaveBeenCalledWith(plan);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.reply.msg4User).toBe(
      `coach.success.mealPlanReady:${JSON.stringify({ count: 2, description: 'high protein' })}`
    );
    expect(result.reply.sumMsg).toBe('Essensplan vorgeschlagen');
    expect(JSON.parse(result.payloadJson)).toEqual({
      type: 'mealPlan',
      mealIds: [],
      count: 2,
      meals: [
        { id: '0', name: 'Oats (Day 1)' },
        { id: '1', name: 'Rice (Day 1)' },
      ],
      draft,
    });
  });

  it('fails when no meal of the plan has a food', async () => {
    mockGenerateMealPlan.mockResolvedValue({ meals: [] });
    mockPrepareMealPlan.mockResolvedValue({ description: '', meals: [] });

    const result = await runMealPlanIntention(aiConfig, conversation, 'nutrition', t);

    expect(result).toEqual({ ok: false, failure: 'mealPlan' });
  });
});

describe('runWorkoutPlanIntention', () => {
  it('fails without preparing when generation returns nothing', async () => {
    mockGenerateWorkoutPlan.mockResolvedValue(null);

    const result = await runWorkoutPlanIntention(aiConfig, conversation, 'exercise', t);

    expect(result).toEqual({ ok: false, failure: 'workoutPlan' });
    expect(mockPrepareWorkoutPlan).not.toHaveBeenCalled();
  });

  it('suggests the plan as an unsaved draft', async () => {
    const plan = { workouts: [] };
    mockGenerateWorkoutPlan.mockResolvedValue(plan);
    mockPrepareWorkoutPlan.mockResolvedValue({
      description: 'three days',
      planName: 'Push Pull Legs',
      templates: [{}, {}, {}],
    });

    const result = await runWorkoutPlanIntention(aiConfig, conversation, 'exercise', t);

    expect(mockPrepareWorkoutPlan).toHaveBeenCalledWith(plan);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.reply.sumMsg).toBe('Trainingsplan vorgeschlagen');
    expect(JSON.parse(result.payloadJson)).toEqual({
      type: 'workoutPlan',
      templateIds: [],
      count: 3,
      planName: 'Push Pull Legs',
      draft: plan,
    });
  });

  it('fails when none of the exercises can be used', async () => {
    mockGenerateWorkoutPlan.mockResolvedValue({});
    mockPrepareWorkoutPlan.mockResolvedValue({ description: '', planName: 'Full', templates: [] });

    const result = await runWorkoutPlanIntention(aiConfig, conversation, 'general', t);

    expect(result).toEqual({ ok: false, failure: 'workoutPlan' });
  });
});

describe('runTrackMealIntention', () => {
  const noProgress = jest.fn();
  const formatEnergy = (kcal: number) => `${kcal} kcal!`;

  it('fails when trackMeal returns nothing', async () => {
    mockTrackMeal.mockResolvedValue(null);

    const result = await runTrackMealIntention(
      aiConfig,
      'eggs',
      undefined,
      noProgress,
      formatEnergy,
      t
    );

    expect(result).toEqual({ ok: false, failure: 'trackMeal' });
  });

  it('fails when trackMeal returns no meals', async () => {
    mockTrackMeal.mockResolvedValue({ meals: [] });

    const result = await runTrackMealIntention(
      aiConfig,
      'eggs',
      undefined,
      noProgress,
      formatEnergy,
      t
    );

    expect(result).toEqual({ ok: false, failure: 'trackMeal' });
  });

  it('totals the normalized kcal, not the model estimate, and marks meals untracked', async () => {
    mockTrackMeal.mockResolvedValue({
      meals: [
        { mealType: 'breakfast', ingredients: [ingredient('Oats', 100)] },
        { mealType: 'lunch', ingredients: [ingredient('Rice', 200.4)] },
      ],
    });
    mockNormalize.mockImplementation(async (items: ReturnType<typeof ingredient>[]) =>
      items.map((item) => ({ ...item, kcal: item.kcal * 2 }))
    );

    const result = await runTrackMealIntention(
      aiConfig,
      'oats and rice',
      undefined,
      noProgress,
      formatEnergy,
      t
    );

    expect(mockNormalize).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(result.reply.sumMsg).toBe('Analysierte Mahlzeiten: 2 (insgesamt 601 kcal)');
    expect(result.reply.msg4User).toBe(
      `coach.success.trackMealReady:${JSON.stringify({
        count: 2,
        meals: 'breakfast, lunch',
        calories: '601 kcal!',
      })}`
    );
    const payload = JSON.parse(result.payloadJson);
    expect(payload.type).toBe('trackMeal');
    expect(payload.meals).toHaveLength(2);
    expect(payload.meals[0].was_tracked).toBe(false);
    expect(payload.meals[0].ingredients[0].kcal).toBe(200);
    expect(payload).not.toHaveProperty('mealImageUri');
    expect(mockSaveImage).not.toHaveBeenCalled();
  });

  it('says no calories in intuitive mode', async () => {
    mockIntuitiveEating.value = true;
    mockTrackMeal.mockResolvedValue({
      meals: [{ mealType: 'breakfast', ingredients: [ingredient('Oats', 100)] }],
    });
    mockNormalize.mockImplementation(async (items) => items);

    const result = await runTrackMealIntention(
      aiConfig,
      'oats',
      undefined,
      noProgress,
      formatEnergy,
      t
    );

    expect(result.ok && result.reply).toEqual({
      msg4User: `coach.success.trackMealReadyNoTotals:${JSON.stringify({
        count: 1,
        meals: 'breakfast',
      })}`,
      sumMsg: 'Analysierte Mahlzeiten: 1',
    });
  });

  it('includes mealImageUri when a photo was given and saved', async () => {
    mockTrackMeal.mockResolvedValue({
      meals: [{ mealType: 'dinner', ingredients: [ingredient('Soup', 150)] }],
    });
    mockNormalize.mockImplementation(async (items: unknown[]) => items);
    mockSaveImage.mockResolvedValue('file:///cache/meal.jpg');

    const result = await runTrackMealIntention(aiConfig, '', 'BASE64', noProgress, formatEnergy, t);

    expect(mockSaveImage).toHaveBeenCalledWith('BASE64');
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(JSON.parse(result.payloadJson).mealImageUri).toBe('file:///cache/meal.jpg');
  });

  it('omits mealImageUri when saving the photo fails', async () => {
    mockTrackMeal.mockResolvedValue({
      meals: [{ mealType: 'dinner', ingredients: [ingredient('Soup', 150)] }],
    });
    mockNormalize.mockImplementation(async (items: unknown[]) => items);
    mockSaveImage.mockRejectedValue(new Error('disk full'));

    const result = await runTrackMealIntention(aiConfig, '', 'BASE64', noProgress, formatEnergy, t);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      throw new Error('expected success');
    }
    expect(JSON.parse(result.payloadJson)).not.toHaveProperty('mealImageUri');
    expect(mockHandleError).toHaveBeenCalledTimes(1);
    expect(mockHandleError).toHaveBeenCalledWith(
      expect.any(Error),
      'chatIntentionRunners.saveMealPhoto',
      { showSnackbar: false }
    );
  });

  it('forwards each trackMeal progress event as the matching line', async () => {
    const onProgress = jest.fn();
    mockTrackMeal.mockImplementation(
      async (_config: unknown, _text: unknown, _image: unknown, listener: (p: unknown) => void) => {
        listener({ step: 'reading', photo: false });
        return null;
      }
    );

    await runTrackMealIntention(aiConfig, 'eggs', undefined, onProgress, formatEnergy, t);

    const expected = mealEstimateProgressLine({ step: 'reading', photo: false });
    expect(expected.key).toBe(MEAL_ESTIMATE_PROGRESS_KEYS.reading);
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress).toHaveBeenCalledWith(expected);
  });
});

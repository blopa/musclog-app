import fs from 'fs';
import path from 'path';

import { AiCustomPromptService } from '@/database/services/AiCustomPromptService';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionService } from '@/database/services/NutritionService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { UserService } from '@/database/services/UserService';
import { settingsGetMock } from '@/database/services/__tests__/settingsGetMock';
import { getActiveCoachPersona } from '@/services/coachPersona';

import {
  getBaseSystemPrompt,
  getChatReplyRules,
  getMealCritiquePrompt,
  getNutritionInsightsPrompt,
  getPersonaSystemPrompt,
} from '../prompts';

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

jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { getMetricsHistory: jest.fn(), getLatest: jest.fn() },
}));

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
  const source = fs.readFileSync(path.join(__dirname, '../prompts.ts'), 'utf8');
  const bodyOf = (name: string) => {
    const start = source.indexOf(`export const ${name} = async (`);
    const next = source.indexOf('\nexport const ', start + 1);

    return source.slice(start, next === -1 ? undefined : next);
  };

  it.each([
    'getChatMessagePromptContent',
    'getNutritionInsightsPrompt',
    'getMealCritiquePrompt',
    'getRecentWorkoutsInsightsPrompt',
    'getWorkoutInsightsPrompt',
    'getRecentWorkoutInsightsPrompt',
    'getWorkoutVolumeInsightsPrompt',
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

describe('intuitive eating mode in nutrition insight and meal critique prompts', () => {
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

  it('omits calorie/macro targets and totals from getMealCritiquePrompt when intuitive mode is enabled', async () => {
    jest.mocked(NutritionGoalService.getCurrent).mockResolvedValue({
      eatingPhase: 'maintenance',
      totalCalories: 2450,
      protein: 165,
      carbs: 260,
      fats: 75,
    } as never);

    const foods = [{ name: 'Greek yogurt with berries', gramWeight: 200 }];
    const totals = { calories: 4137, protein: 211, carbs: 53, fat: 67 };

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(false);
    const standard = await getMealCritiquePrompt('breakfast', foods, totals, 'en-US');
    expect(standard).toContain('Daily nutrition targets:');
    expect(standard).toContain('2450 kcal');
    expect(standard).toContain('Combined totals:');
    expect(standard).toContain('4137 kcal');
    expect(standard).toContain('macro distribution');

    jest.mocked(SettingsService.getIntuitiveEatingMode).mockResolvedValue(true);
    const intuitive = await getMealCritiquePrompt('breakfast', foods, totals, 'en-US');
    expect(intuitive).toContain('calorie and macro numbers hidden');
    expect(intuitive).toContain('Greek yogurt with berries');
    expect(intuitive).toContain('qualitative critique');
    expect(intuitive).not.toContain('Daily nutrition targets:');
    expect(intuitive).not.toContain('2450');
    expect(intuitive).not.toContain('165g');
    expect(intuitive).not.toContain('Combined totals:');
    expect(intuitive).not.toContain('4137');
    expect(intuitive).not.toContain('211g');
    expect(intuitive).not.toContain('macro distribution');
  });
});

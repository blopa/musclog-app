import { notifyUserFacingAiError } from '../aiErrorNotice';
import * as coachAI from '../coachAI';
import * as coachFeatures from '../coachFeatures';
import { handleError } from '../handleError';

const mockCreate = jest.fn();

jest.mock('openai', () => {
  const actual = jest.requireActual('openai');
  const Mock: any = function MockOpenAI() {
    return { chat: { completions: { create: (...a: unknown[]) => mockCreate(...a) } } };
  };

  Object.assign(Mock, actual.default ?? actual);
  return { __esModule: true, default: Mock };
});
jest.mock('../onDeviceAi', () => ({
  sendOnDeviceMessage: jest.fn(),
  sendOnDeviceStructured: jest.fn(),
  streamOnDeviceMessage: jest.fn(),
}));
jest.mock('../gemini', () => ({ configureBasicGenAI: jest.fn() }));
jest.mock('../handleError', () => ({ handleError: jest.fn() }));
jest.mock('../aiErrorNotice', () => ({ notifyUserFacingAiError: jest.fn() }));
jest.mock('@/utils/aiImage', () => ({
  prepareOwnKeyImage: jest.fn(async (base64: string, mimeType: string) => ({ base64, mimeType })),
}));
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async (setting: { type: string }) =>
      setting.type === 'send_foundation_foods_to_llm' ? false : 'off'
    ),
  },
}));
jest.mock('@/services/coachReviewPrompts', () => ({
  getDiaryCritiquePrompt: jest.fn(async () => ({ prompt: 'SYSTEM', sources: [] })),
}));
jest.mock('../prompts', () => ({
  ...jest.requireActual('../prompts'),
  getNutritionInsightsPrompt: jest.fn(async () => 'SYSTEM'),
  getWorkoutInsightsPrompt: jest.fn(async () => 'SYSTEM'),
  getRecentWorkoutInsightsPromptByLogId: jest.fn(async () => 'SYSTEM'),
  getRecentWorkoutsInsightsPrompt: jest.fn(async () => 'SYSTEM'),
  getWorkoutVolumeInsightsPrompt: jest.fn(async () => 'SYSTEM'),
  getCalculateNextWorkoutVolumePrompt: jest.fn(async () => 'SYSTEM'),
  getParsePastWorkoutsPrompt: jest.fn(async () => 'SYSTEM'),
  getRetrospectiveNutritionPrompt: jest.fn(async () => 'SYSTEM'),
  withCustomPrompts: jest.fn(async (prompt: string) => prompt),
}));

const config: coachAI.CoachAIConfig = {
  provider: 'openai',
  model: 'gpt',
  apiKey: 'k',
  language: 'en-US',
};

const FUNCTIONS: [string, () => Promise<unknown>][] = [
  [
    'getNutritionInsights',
    () => coachFeatures.getNutritionInsights(config, '2026-11-01', '2026-11-07'),
  ],
  ['getWorkoutInsights', () => coachFeatures.getWorkoutInsights(config, 'Legs')],
  ['getRecentWorkoutInsights', () => coachFeatures.getRecentWorkoutInsights(config, 'log-1')],
  [
    'getRecentWorkoutsInsights',
    () => coachFeatures.getRecentWorkoutsInsights(config, '2026-11-01', '2026-11-07'),
  ],
  ['getWorkoutVolumeInsights', () => coachFeatures.getWorkoutVolumeInsights(config, 'Legs')],
  ['getDiaryCritique', () => coachFeatures.getDiaryCritique(config, '2026-11-01', undefined)],
  [
    'calculateNextWorkoutVolume',
    () => coachFeatures.calculateNextWorkoutVolume(config, 'Legs', {}),
  ],
  [
    'extractMacrosFromLabelPhoto',
    () => coachFeatures.extractMacrosFromLabelPhoto(config, 'AAAA', { energyUnit: '', note: '' }),
  ],
  [
    'extractMacrosFromLabelText',
    () =>
      coachFeatures.extractMacrosFromLabelText(config, 'Protein 10 g', {
        energyUnit: '',
        note: '',
      }),
  ],
  ['parsePastWorkouts', () => coachFeatures.parsePastWorkouts(config, 'bench 5x5', [])],
  [
    'parseRetrospectiveNutrition',
    () => coachFeatures.parseRetrospectiveNutrition(config, 'two eggs', '2026-11-01'),
  ],
  ['generateMealPlan', () => coachFeatures.generateMealPlan(config, [])],
  ['generateWorkoutPlan', () => coachFeatures.generateWorkoutPlan(config, [])],
];

describe('a workout feedback that answers', () => {
  it('says it was written from the profile and that workout', async () => {
    mockCreate.mockReset();
    mockCreate.mockResolvedValue({ choices: [{ message: { content: 'Strong session.' } }] });

    await expect(coachFeatures.getRecentWorkoutInsights(config, 'log-1')).resolves.toEqual({
      text: 'Strong session.',
      sources: [{ kind: 'profile' }, { kind: 'workout' }],
    });
  });
});

describe('a failing user-facing AI function', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockCreate.mockReset();
    jest.mocked(handleError).mockClear();
    jest.mocked(notifyUserFacingAiError).mockClear();
    mockCreate.mockRejectedValue(Object.assign(new Error('boom'), { status: 400 }));
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(FUNCTIONS)(
    '%s answers null, tells the person and reports to Sentry',
    async (name, run) => {
      await expect(run()).resolves.toBeNull();

      expect(notifyUserFacingAiError).toHaveBeenCalledTimes(1);
      expect(handleError).toHaveBeenCalledWith(
        expect.any(Error),
        `coachAI.${name}`,
        expect.anything()
      );
    }
  );
});

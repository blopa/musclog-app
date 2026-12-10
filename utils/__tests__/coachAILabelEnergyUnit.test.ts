import { type CoachAIConfig } from '../coachAI';
import { extractMacrosFromLabelText } from '../coachFeatures';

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
jest.mock('@/database/services/DebugDumpService', () => ({
  DebugDumpService: { logJsonEvent: jest.fn() },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: jest.fn(async () => 'off'),
    getSendFoundationFoodsToLlm: jest.fn(async () => false),
  },
}));
jest.mock('../prompts', () => ({
  ...jest.requireActual('../prompts'),
  getActiveCustomPrompts: jest.fn(async () => ''),
}));

const openai: CoachAIConfig = { provider: 'openai', model: 'gpt', apiKey: 'k', language: 'en-US' };
const reply = (value: unknown) => ({ choices: [{ message: { content: JSON.stringify(value) } }] });

describe('extractMacrosFromLabelText energy unit', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockCreate.mockReset();
  });
  afterEach(() => jest.restoreAllMocks());

  it('reads a kilojoule label and returns kcal without a kj key', async () => {
    mockCreate.mockResolvedValue(
      reply({ name: 'Muesli', kj: 1540, protein: 10, carbs: 60, fat: 8, fiber: 8, grams: 100 })
    );

    const result = await extractMacrosFromLabelText(openai, 'Energy 1540 kJ', null, 'kj');

    expect(result?.kcal).toBeCloseTo(1540 / 4.184, 5);
    expect(result).not.toHaveProperty('kj');
    expect(
      mockCreate.mock.calls[0][0].response_format.json_schema.schema.properties
    ).toHaveProperty('kj');
  });

  it('returns a kcal reply unchanged when no unit is given', async () => {
    mockCreate.mockResolvedValue(
      reply({ name: 'Muesli', kcal: 368, protein: 10, carbs: 60, fat: 8, fiber: 8, grams: 100 })
    );

    const result = await extractMacrosFromLabelText(openai, 'Energy 368 kcal');

    expect(result).toMatchObject({ kcal: 368 });
  });
});

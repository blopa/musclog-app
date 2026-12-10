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
const muesli = { name: 'Muesli', protein: 10, carbs: 60, fat: 8, fiber: 8, grams: 100 };
const hint = (energyUnit: '' | 'kcal' | 'kj', note = '') => ({ energyUnit, note });
const sentRequest = (call = 0) => mockCreate.mock.calls[call][0];
const systemPrompt = (call = 0) =>
  sentRequest(call).messages.find((message: { role: string }) => message.role === 'system')
    .content as string;
const userMessage = (call = 0) =>
  sentRequest(call).messages.find((message: { role: string }) => message.role === 'user')
    .content as string;

describe('extractMacrosFromLabelText energy unit', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockCreate.mockReset();
  });
  afterEach(() => jest.restoreAllMocks());

  it('converts a kilojoule energy text to kcal', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '1540 kJ' }));

    const result = await extractMacrosFromLabelText(openai, 'Energy 1540 kJ', hint('kj'));

    expect(result?.nutriments['energy-kcal_100g']).toBeCloseTo(1540 / 4.184, 5);
    expect(result).not.toHaveProperty('kj');
  });

  it('reads the kilocalorie figure of a label printed in both units when no unit is asked for', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '1540 kJ / 368 kcal' }));

    const result = await extractMacrosFromLabelText(openai, 'Energy 1540 kJ / 368 kcal', hint(''));

    expect(result?.nutriments['energy-kcal_100g']).toBe(368);
  });

  it('reads the kilojoule figure of a label printed in both units when kilojoules are asked for', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '1540 kJ / 368 kcal' }));

    const result = await extractMacrosFromLabelText(
      openai,
      'Energy 1540 kJ / 368 kcal',
      hint('kj')
    );

    expect(result?.nutriments['energy-kcal_100g']).toBeCloseTo(1540 / 4.184, 5);
  });

  it('asks for kilojoules in the system prompt when the label is read in kJ', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '1540 kJ' }));

    await extractMacrosFromLabelText(openai, 'Energy 1540 kJ', hint('kj'));

    expect(systemPrompt()).toContain('copy the energy in kJ word for word');
  });

  it('sends the note as the user message and never a user description', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '368 kcal' }));

    await extractMacrosFromLabelText(openai, 'Energy 368 kcal', hint('', 'per bar'));

    expect(userMessage()).toContain('Note about this label: per bar');
    expect(JSON.stringify(sentRequest())).not.toContain('User description');
  });

  it('reads the kilocalories printed beside a kilojoule energy value', async () => {
    mockCreate.mockResolvedValue(reply({ ...muesli, energyText: '230 kJ' }));

    const result = await extractMacrosFromLabelText(openai, 'Calories 230', hint(''));

    expect(result?.nutriments['energy-kcal_100g']).toBeCloseTo(230, 5);
  });
});

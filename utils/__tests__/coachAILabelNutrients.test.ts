import { type CoachAIConfig } from '../coachAI';
import { extractMacrosFromLabelText } from '../coachFeatures';

const mockLocal = jest.fn();
const mockCloud = jest.fn();

jest.mock('openai', () => {
  const actual = jest.requireActual('openai');
  const Mock: any = function MockOpenAI() {
    return { chat: { completions: { create: (...a: unknown[]) => mockCloud(...a) } } };
  };

  Object.assign(Mock, actual.default ?? actual);
  return { __esModule: true, default: Mock };
});
jest.mock('../onDeviceLocal', () => ({
  sendLocalStructuredRaw: (...a: unknown[]) => mockLocal(...a),
}));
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
  SettingsService: { get: jest.fn(async () => 'off') },
}));
jest.mock('../prompts', () => ({
  ...jest.requireActual('../prompts'),
  withCustomPrompts: jest.fn(async (prompt: string) => prompt),
}));

const onDevice: CoachAIConfig = {
  provider: 'on-device',
  model: 'm',
  engine: 'gguf',
  vision: true,
  language: 'en-US',
};
const openai: CoachAIConfig = { provider: 'openai', model: 'gpt', apiKey: 'k', language: 'en-US' };
const hint = { energyUnit: '' as const, note: '' };
const text = [
  'Per 30 g Per 100 g',
  'Fat 3 g 10 g',
  'saturates 1.2 g 4 g',
  'Carbohydrate 15 g 50 g',
  'sugars 6 g 20 g',
  'Protein 3 g 10 g',
  'Salt 0.3 g 1 g',
].join('\n');
const macros = { name: 'Bar', energyText: '330 kcal', fiber: 0 };
const perServing = { ...macros, fat: 3, carbs: 15, protein: 3, grams: 30 };
const per100 = { ...macros, fat: 10, carbs: 50, protein: 10, grams: 100 };

beforeEach(() => {
  mockLocal.mockReset();
  mockCloud.mockReset();
});

describe('nutrients printed on a scanned label', () => {
  it.each([
    ['per 100 g', per100],
    ['per serving', perServing],
  ])('keeps them per 100 g when the on-device model read %s', async (_column, reply) => {
    mockLocal.mockResolvedValue(JSON.stringify(reply));

    const product = await extractMacrosFromLabelText(onDevice, text, hint);

    expect(mockLocal).toHaveBeenCalledTimes(1);
    expect(product?.nutrition.fat).toBeCloseTo(10);
    expect(product?.nutrition.micros?.saturatedFat).toBeCloseTo(4);
    expect(product?.nutrition.micros?.sugar).toBeCloseTo(20);
    expect(product?.nutrition.micros?.sodium).toBeCloseTo(0.4);
  });

  it('corrects macros and a weight the on-device model misread', async () => {
    mockLocal.mockResolvedValue(
      JSON.stringify({ ...macros, energyText: '1382', fat: 0, carbs: 330, protein: 10, grams: 1 })
    );

    const product = await extractMacrosFromLabelText(
      onDevice,
      `Per 100 g\nEnergy 1381 kJ / 330 kcal\nFat 10 g\nCarbohydrate 50 g\nProtein 10 g`,
      hint
    );

    expect(product?.serving_size).toBe(100);
    expect(product?.nutrition).toMatchObject({ calories: 330, fat: 10, carbs: 50, protein: 10 });
  });

  it('reads the table from where the lines sit in the photo', async () => {
    mockLocal.mockResolvedValue(
      JSON.stringify({ ...macros, fat: 1, carbs: 1, protein: 1, grams: 1 })
    );
    const names = ['Per 100 g', 'Energy', 'Fat', 'Carbohydrate', 'Protein'];
    const values = ['', '330 kcal', '10 g', '50 g', '10 g'];
    const column = (texts: string[], x: number) => ({
      text: texts.join('\n'),
      lines: texts.map((line, row) => ({
        text: line,
        frame: { x, y: row * 30, width: 80, height: 20 },
      })),
    });

    const product = await extractMacrosFromLabelText(
      onDevice,
      [...names, 'Net 250 g', ...values].join('\n'),
      { ...hint, blocks: [column(names, 0), column(values, 300)] }
    );

    expect(product?.nutrition).toMatchObject({ calories: 330, fat: 10, carbs: 50, protein: 10 });
  });

  it('leaves them unknown when the label does not print them', async () => {
    mockLocal.mockResolvedValue(JSON.stringify(per100));

    const product = await extractMacrosFromLabelText(
      onDevice,
      'Fat 10 g\nCarbohydrate 50 g\nProtein 10 g',
      hint
    );

    expect(product?.nutrition.micros).toBeUndefined();
  });

  it('does not touch what a cloud model answered', async () => {
    const reply = { ...per100, saturatedFat: 3, sugar: null, salt: null, sodiumMg: null };
    mockCloud.mockResolvedValue({ choices: [{ message: { content: JSON.stringify(reply) } }] });

    const product = await extractMacrosFromLabelText(openai, text, hint);

    expect(product?.nutrition.micros).toEqual({ saturatedFat: 3 });
  });
});

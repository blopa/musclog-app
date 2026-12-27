import type { CoachAIConfig } from '../coachAI';
import { estimateNutrients } from '../coachNutrients';

const mockGenerate = jest.fn();
const mockReport = jest.fn();

jest.mock('../coachAI', () => ({
  generateStructured: (...args: unknown[]) => mockGenerate(...args),
  mealSchemaDialect: () => 'openai',
  reportAiError: (...args: unknown[]) => mockReport(...args),
}));

const cloud = {
  provider: 'openai',
  model: 'm',
  failover: { candidates: [] },
} as unknown as CoachAIConfig;
const local = { provider: 'local', model: 'm' } as CoachAIConfig;

const food = (name: string) => ({
  name,
  calories: 50,
  protein: 1,
  carbs: 10,
  fat: 1,
  fiber: 2,
});
const foods = (count: number) => Array.from({ length: count }, (_, index) => food(`Food ${index}`));

const namesAsked = (call: number): string[] => {
  const [, { systemPrompt }] = mockGenerate.mock.calls[call];

  return JSON.parse(systemPrompt.slice(systemPrompt.lastIndexOf('\n') + 1)).map(
    ({ name }: { name: string }) => name
  );
};

describe('estimateNutrients', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGenerate.mockImplementation(async (_config, { systemPrompt }) => ({
      foods: JSON.parse(systemPrompt.slice(systemPrompt.lastIndexOf('\n') + 1)).map(
        (asked: string | { name: string }) => ({
          name: typeof asked === 'string' ? asked : asked.name,
          calciumMg: 40,
        })
      ),
    }));
  });

  it('asks for a whole meal in one background request that never moves to another provider', async () => {
    const micros = await estimateNutrients(cloud, foods(5));

    expect(mockGenerate).toHaveBeenCalledTimes(1);
    expect(mockGenerate.mock.calls[0][0]).toMatchObject({ background: true, failover: undefined });
    expect(micros).toEqual(Array(5).fill({ calcium: 0.04 }));
  });

  it('sends a small model fewer foods at a time', async () => {
    await estimateNutrients(local, foods(5));

    expect(mockGenerate).toHaveBeenCalledTimes(2);
    expect(namesAsked(0)).toHaveLength(4);
    expect(namesAsked(1)).toEqual(['Food 4']);
  });

  it('sends the larger model on the phone the names only, and asks the others nothing', async () => {
    const onDevice = { provider: 'on-device', model: 'm', engine: 'gguf', vision: true };
    const textModel = { ...onDevice, textModel: true } as CoachAIConfig;

    await estimateNutrients(textModel, [food('Rice')]);
    expect(mockGenerate.mock.calls[0][1].systemPrompt).toMatch(
      /^Nutrition facts labels: .*\["Rice"\]$/s
    );

    mockGenerate.mockClear();
    for (const config of [onDevice, { ...onDevice, engine: 'apple' }]) {
      expect(await estimateNutrients(config as CoachAIConfig, [food('Rice')])).toEqual([undefined]);
    }

    expect(mockGenerate).not.toHaveBeenCalled();
  });

  it('asks once for a food that is there twice and answers both', async () => {
    const micros = await estimateNutrients(cloud, [food('Rice'), food('Egg'), food('rice')]);

    expect(namesAsked(0)).toHaveLength(2);
    expect(micros).toEqual(Array(3).fill({ calcium: 0.04 }));
  });

  it('pairs answers by name and leaves an unanswered food unknown', async () => {
    mockGenerate.mockResolvedValue({ foods: [{ name: 'Egg', ironMg: 2 }] });

    expect(await estimateNutrients(cloud, [food('Rice'), food('Egg')])).toEqual([
      undefined,
      { iron: 0.002 },
    ]);
  });

  it('keeps the batches that arrived when a later one fails, and stops asking', async () => {
    mockGenerate
      .mockResolvedValueOnce({ foods: [{ name: 'Food 0', ironMg: 2 }] })
      .mockRejectedValueOnce(new Error('offline'));

    const micros = await estimateNutrients(local, foods(12));

    expect(micros[0]).toEqual({ iron: 0.002 });
    expect(micros.slice(1).every((answer) => answer === undefined)).toBe(true);
    expect(mockGenerate).toHaveBeenCalledTimes(2);
    expect(mockReport).toHaveBeenCalledTimes(1);
  });

  it('knows nothing when the reply is empty', async () => {
    mockGenerate.mockResolvedValue(null);

    expect(await estimateNutrients(cloud, [food('Rice')])).toEqual([undefined]);
  });
});

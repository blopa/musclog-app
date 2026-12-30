type SeededMetric = { type?: string; valueRaw?: string; unitRaw?: string };

const created: SeededMetric[] = [];

jest.mock('@/database/database-instance', () => ({
  database: {
    write: jest.fn(async (work: () => Promise<void>) => work()),
    get: jest.fn(() => ({
      create: jest.fn(async (build: (metric: SeededMetric) => void) => {
        const metric: SeededMetric = {};
        build(metric);
        created.push(metric);
      }),
    })),
  },
}));

jest.mock('@/database/encryptionHelpers', () => ({
  encryptNutritionLogSnapshot: jest.fn(),
  encryptUserMetricFields: jest.fn(async ({ value, unit }: { value: number; unit: string }) => ({
    value: String(value),
    unit,
  })),
}));

import { seedUserMetrics } from '@/database/seeders/dev';

describe('demo body metrics', () => {
  beforeEach(() => {
    created.length = 0;
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('records a height beside the weigh-ins, so calories burned can be estimated', async () => {
    await seedUserMetrics();

    expect(created.filter((metric) => metric.type === 'height')).toEqual([
      expect.objectContaining({ valueRaw: '180', unitRaw: 'cm' }),
    ]);
  });

  it('works out the demo BMI from that same height', async () => {
    await seedUserMetrics();

    const weight = created.find((metric) => metric.type === 'weight');
    const bmi = created.find((metric) => metric.type === 'bmi');

    expect(Number(bmi?.valueRaw)).toBeCloseTo(Number(weight?.valueRaw) / 1.8 ** 2);
  });
});

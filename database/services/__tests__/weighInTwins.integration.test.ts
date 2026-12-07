import '@/database/services/__tests__/cycleTestSetup';

jest.mock('@/services/healthConnectFitness', () => ({
  writeUserMetricToHealthConnect: jest.fn(async () => undefined),
}));

import { database } from '@/database/database-instance';
import { UserMetricService } from '@/database/services/UserMetricService';
import { hasWeighInTwin, readWeighInCandidates } from '@/database/services/weighInTwins';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();
const MINUTE = 60_000;

beforeEach(async () => {
  await database.write(() => database.unsafeResetDatabase());
});

describe('weigh-in twins', () => {
  it('reads a weight stored in pounds as kilograms', async () => {
    await UserMetricService.createMetrics([
      { type: 'weight', value: 171.9, unit: 'lbs', date: NOW, timezone: 'UTC' },
    ]);

    const [row] = await readWeighInCandidates('weight', NOW);

    expect(row.value).toBeCloseTo(77.97, 1);
  });

  it('finds a pounds row as the twin of the same weight in kilograms', async () => {
    await UserMetricService.createMetrics([
      { type: 'weight', value: 171.9, unit: 'lbs', date: NOW, timezone: 'UTC' },
    ]);

    expect(await hasWeighInTwin('weight', NOW + MINUTE, 77.95)).toBe(true);
    expect(await hasWeighInTwin('weight', NOW + MINUTE, 85)).toBe(false);
  });

  it('matches body fat and leaves every other metric type alone', async () => {
    await UserMetricService.createMetrics([
      { type: 'body_fat', value: 18.2, unit: '%', date: NOW, timezone: 'UTC' },
      { type: 'height', value: 180, unit: 'cm', date: NOW, timezone: 'UTC' },
    ]);

    expect(await hasWeighInTwin('body_fat', NOW, 18.2)).toBe(true);
    expect(await hasWeighInTwin('height', NOW, 180)).toBe(false);
  });
});

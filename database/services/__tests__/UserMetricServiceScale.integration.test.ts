import '@/database/services/__tests__/cycleTestSetup';

const mockWriteToHealth = jest.fn();

jest.mock('@/services/healthConnectFitness', () => ({
  writeUserMetricToHealthConnect: (...args: unknown[]) => mockWriteToHealth(...args),
}));

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { DatabaseRepairService } from '@/database/services/DatabaseRepairService';
import { UserMetricService } from '@/database/services/UserMetricService';

const DAY = new Date(2026, 10, 26).getTime();

beforeEach(() => {
  mockWriteToHealth.mockReset();
  mockWriteToHealth.mockResolvedValue(undefined);
});

describe('UserMetricService with a scale reading', () => {
  it('stores the reading id on every row it created', async () => {
    const created = await UserMetricService.createMetrics([
      { type: 'weight', value: 80, unit: 'kg', date: DAY, timezone: 'UTC', scaleReadingId: 'r-1' },
      { type: 'body_fat', value: 18, unit: '%', date: DAY, timezone: 'UTC', scaleReadingId: 'r-1' },
    ]);

    const stored = await Promise.all(
      created.map((metric: UserMetric) => database.get<UserMetric>('user_metrics').find(metric.id))
    );
    expect(stored.map((metric) => metric.scaleReadingId)).toEqual(['r-1', 'r-1']);
  });

  it('tells Health Connect a scale recorded the row', async () => {
    await UserMetricService.createMetrics([
      { type: 'weight', value: 80, unit: 'kg', date: DAY, timezone: 'UTC', scaleReadingId: 'r-1' },
    ]);

    expect(mockWriteToHealth).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'weight', value: 80, recording: 'scale' })
    );
  });

  it('keeps a hand-entered row a manual entry', async () => {
    await UserMetricService.createMetrics([
      { type: 'weight', value: 80, unit: 'kg', date: DAY, timezone: 'UTC' },
    ]);

    expect(mockWriteToHealth).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'weight', recording: undefined })
    );
  });

  it('marks a single created metric the same way', async () => {
    const metric = await UserMetricService.createMetric({
      type: 'weight',
      value: 79,
      unit: 'kg',
      date: DAY,
      timezone: 'UTC',
      scaleReadingId: 'r-2',
    });

    expect(metric.scaleReadingId).toBe('r-2');
    expect(mockWriteToHealth).toHaveBeenCalledWith(
      expect.objectContaining({ metricId: metric.id, recording: 'scale' })
    );
  });

  it('does not write a row back to Health Connect when it came from there', async () => {
    await UserMetricService.createMetrics([
      {
        type: 'weight',
        value: 80,
        unit: 'kg',
        date: DAY,
        timezone: 'UTC',
        externalId: 'hc-1',
        scaleReadingId: 'r-1',
      },
    ]);

    expect(mockWriteToHealth).not.toHaveBeenCalled();
  });

  it('does not write the rows again when something after the commit fails', async () => {
    const repair = jest
      .spyOn(DatabaseRepairService, 'repairIfNeeded')
      .mockResolvedValue({ attempted: true, reindexed: true, deletedRootIds: [] });
    const mirror = jest
      .spyOn(UserMetricService, 'mirrorToHealthPlatform')
      .mockRejectedValueOnce(new Error('after commit'));
    const rows = () => database.get<UserMetric>('user_metrics').query().fetchCount();
    const before = await rows();

    await expect(
      UserMetricService.createMetrics([
        { type: 'weight', value: 80, unit: 'kg', date: DAY, timezone: 'UTC' },
      ])
    ).rejects.toThrow('after commit');

    expect(await rows()).toBe(before + 1);
    expect(repair).not.toHaveBeenCalled();
    repair.mockRestore();
    mirror.mockRestore();
  });
});

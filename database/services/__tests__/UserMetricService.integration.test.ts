import '@/database/services/__tests__/cycleTestSetup';

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { UserMetricService } from '@/database/services/UserMetricService';

const DAY = new Date(2026, 10, 26).getTime();

describe('UserMetricService.createMetrics', () => {
  it('returns an empty list and does not touch the database for no input', async () => {
    const writeSpy = jest.spyOn(database, 'write');

    await expect(UserMetricService.createMetrics([])).resolves.toEqual([]);
    expect(writeSpy).not.toHaveBeenCalled();

    writeSpy.mockRestore();
  });

  it('writes every metric in one database write and one batch', async () => {
    const writeSpy = jest.spyOn(database, 'write');
    const batchSpy = jest.spyOn(database, 'batch');

    const created = await UserMetricService.createMetrics([
      { type: 'chest', value: 102, unit: 'cm', date: DAY, timezone: 'UTC' },
      { type: 'waist', value: 84, unit: 'cm', date: DAY, timezone: 'UTC' },
      { type: 'neck', value: 38, unit: 'cm', date: DAY, timezone: 'UTC' },
    ]);

    expect(created).toHaveLength(3);
    expect(created.map((metric: UserMetric) => metric.type)).toEqual(['chest', 'waist', 'neck']);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(batchSpy).toHaveBeenCalledTimes(1);

    writeSpy.mockRestore();
    batchSpy.mockRestore();
  });

  it('stores each value encrypted and keeps the day and timezone', async () => {
    const [metric] = await UserMetricService.createMetrics([
      { type: 'arms', value: 38.1, unit: 'cm', date: DAY, timezone: 'Europe/Amsterdam' },
    ]);

    expect(metric.valueRaw).toBeTruthy();
    expect(metric.valueRaw).not.toBe('38.1');
    expect(metric.date).toBe(DAY);
    expect(metric.timezone).toBe('Europe/Amsterdam');
  });

  it('stores a note on the rows that carry one, in the same write', async () => {
    const writeSpy = jest.spyOn(database, 'write');

    const created = await UserMetricService.createMetrics([
      { type: 'weight', value: 80, unit: 'kg', date: DAY, timezone: 'UTC', note: ' fasted ' },
      { type: 'mood', value: 4, unit: '', date: DAY, timezone: 'UTC' },
    ]);

    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(await created[0].getNote()).toBe('fasted');
    expect(await created[1].getNote()).toBeUndefined();

    writeSpy.mockRestore();
  });
});

describe('UserMetricService.getMetricsHistory', () => {
  it('lists the later-saved weigh-in first when two share a day', async () => {
    const earlier = await UserMetricService.createMetric({
      type: 'weight',
      value: 80,
      unit: 'kg',
      date: DAY,
      timezone: 'UTC',
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const later = await UserMetricService.createMetric({
      type: 'weight',
      value: 81,
      unit: 'kg',
      date: DAY,
      timezone: 'UTC',
    });

    expect(later.updatedAt).toBeGreaterThan(earlier.updatedAt);

    const history = await UserMetricService.getMetricsHistory('weight');

    expect(history.map((metric: UserMetric) => metric.id)).toEqual([later.id, earlier.id]);
  });

  it('keeps the later-saved weigh-in first when the history is limited to one', async () => {
    const earlier = await UserMetricService.createMetric({
      type: 'weight',
      value: 80,
      unit: 'kg',
      date: DAY,
      timezone: 'UTC',
    });
    await new Promise((resolve) => setTimeout(resolve, 5));
    const later = await UserMetricService.createMetric({
      type: 'weight',
      value: 81,
      unit: 'kg',
      date: DAY,
      timezone: 'UTC',
    });

    const history = await UserMetricService.getMetricsHistory('weight', undefined, 1);

    expect(history.map((metric: UserMetric) => metric.id)).toEqual([later.id]);
    expect(history[0].id).not.toBe(earlier.id);
  });
});

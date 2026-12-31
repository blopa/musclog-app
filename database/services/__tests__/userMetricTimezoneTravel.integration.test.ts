import '@/database/services/__tests__/cycleTestSetup';

import { UserMetricService } from '@/database/services/UserMetricService';
import { localDayClosedRangeMaxMs, localDayStartMs } from '@/utils/calendarDate';
import { offsetMinutesToTimezone } from '@/utils/timezoneOffset';

const YEAR = new Date().getFullYear() - 1;
const HONOLULU = -600;
const KIRITIMATI = 840;

const midnightIn = (offsetMinutes: number, month: number, dayOfMonth: number) =>
  Date.UTC(YEAR, month, dayOfMonth) - offsetMinutes * 60000;

const viewerDay = (dayOfMonth: number) => new Date(YEAR, 11, dayOfMonth);

const historyOn = (firstDay: number, lastDay = firstDay) =>
  UserMetricService.getMetricsHistory('weight', {
    startDate: localDayStartMs(viewerDay(firstDay)),
    endDate: localDayClosedRangeMaxMs(viewerDay(lastDay)),
  });

describe('body metrics when the device timezone changes', () => {
  it.each([
    ['west of here', HONOLULU],
    ['east of here', KIRITIMATI],
    ['an hour either side', 60],
  ])('keeps a weigh-in recorded %s on the day it was entered', async (_label, offset) => {
    await UserMetricService.createMetrics([
      {
        type: 'weight',
        value: 80,
        unit: 'kg',
        date: midnightIn(offset, 11, 17),
        timezone: offsetMinutesToTimezone(offset),
      },
    ]);

    expect(await historyOn(17)).toHaveLength(1);
    expect(await historyOn(16)).toHaveLength(0);
    expect(await historyOn(18)).toHaveLength(0);
    expect(await historyOn(16, 18)).toHaveLength(1);
  });

  it.each([
    ['west of here', HONOLULU],
    ['east of here', KIRITIMATI],
  ])('finds a weigh-in recorded %s as the latest on or before its day', async (_label, offset) => {
    await UserMetricService.createMetrics([
      {
        type: 'weight',
        value: 80,
        unit: 'kg',
        date: midnightIn(offset, 11, 17),
        timezone: offsetMinutesToTimezone(offset),
      },
    ]);

    const onItsDay = await UserMetricService.getLatestOnOrBefore(
      'weight',
      localDayClosedRangeMaxMs(viewerDay(17))
    );
    const dayBefore = await UserMetricService.getLatestOnOrBefore(
      'weight',
      localDayClosedRangeMaxMs(viewerDay(16))
    );

    expect(onItsDay?.timezone).toBe(offsetMinutesToTimezone(offset));
    expect(dayBefore).toBeNull();
  });
});

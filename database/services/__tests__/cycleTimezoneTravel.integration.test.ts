import { cycleTestDay as day } from '@/database/services/__tests__/cycleTestSetup';
import { newCycle } from '@/database/services/__tests__/cycleRecordHelpers';

import { database } from '@/database/database-instance';
import { encryptCyclePayload, primeCycleEncryption } from '@/database/cyclePayload';
import type CycleDayLog from '@/database/models/CycleDayLog';
import type CyclePeriod from '@/database/models/CyclePeriod';
import {
  CycleRepository,
  clearCycleDtoCache,
  readDayLogs,
  readPeriods,
} from '@/database/repositories/CycleRepository';
import { CycleDayLogService } from '@/database/services/CycleDayLogService';
import { CyclePeriodService } from '@/database/services/CyclePeriodService';
import { localDayStartMs } from '@/utils/calendarDate';
import { blankDayLog } from '@/utils/cycle/dayLog';
import { offsetMinutesToTimezone } from '@/utils/timezoneOffset';

const YEAR = new Date().getFullYear() - 1;
const HONOLULU = -600;
const KIRITIMATI = 840;

const midnightIn = (offsetMinutes: number, month: number, dayOfMonth: number) =>
  Date.UTC(YEAR, month, dayOfMonth) - offsetMinutes * 60000;

async function storePeriodRecordedIn(
  cycleId: string,
  offsetMinutes: number,
  startMonth: number,
  startDay: number,
  endDay: number,
  stampedOffsetMinutes = offsetMinutes
) {
  await primeCycleEncryption();
  const payload = {
    startDate: midnightIn(offsetMinutes, startMonth, startDay),
    endDate: midnightIn(offsetMinutes, startMonth, endDay),
    endKind: 'logged',
    timezone: offsetMinutesToTimezone(stampedOffsetMinutes),
    excludedFromStats: false,
    note: '',
  };
  const cipher = await encryptCyclePayload(payload);
  await database.write(() =>
    database.get<CyclePeriod>('cycle_periods').create((record) => {
      record.cycleId = cycleId;
      record.payload = cipher;
      record.createdAt = Date.now();
      record.updatedAt = Date.now();
      record.deletedAt = null;
    })
  );
}

const readLivePeriods = async (cycleId: string) => {
  clearCycleDtoCache();

  return readPeriods(await CycleRepository.periods(cycleId).fetch());
};

describe('cycle dates when the device timezone changes', () => {
  it.each([
    ['west of here', HONOLULU],
    ['east of here', KIRITIMATI],
    ['an hour either side', 60],
  ])('shows a period recorded %s on the dates it was entered', async (_label, offset) => {
    const cycleId = await newCycle();
    await storePeriodRecordedIn(cycleId, offset, 11, 17, 20);

    const [period] = await readLivePeriods(cycleId);

    expect(period.startDate).toBe(localDayStartMs(new Date(YEAR, 11, 17)));
    expect(period.endDate).toBe(localDayStartMs(new Date(YEAR, 11, 20)));
  });

  it('keeps the entered day when the stamped offset is an hour off because of daylight saving', async () => {
    const cycleId = await newCycle();
    await storePeriodRecordedIn(cycleId, 120, 9, 22, 25, 60);

    const [period] = await readLivePeriods(cycleId);

    expect(period.startDate).toBe(localDayStartMs(new Date(YEAR, 9, 22)));
    expect(period.endDate).toBe(localDayStartMs(new Date(YEAR, 9, 25)));
  });

  it('leaves a period recorded in this timezone exactly as stored', async () => {
    const cycleId = await newCycle();
    const created = await CyclePeriodService.create(cycleId, {
      startDate: day(10),
      endDate: day(13),
    });

    const [period] = await readLivePeriods(cycleId);

    expect(period).toMatchObject({
      startDate: day(10),
      endDate: day(13),
      timezone: created.timezone,
    });
  });

  it('writes a moved period back on the day it shows, so the next read agrees', async () => {
    const cycleId = await newCycle();
    await storePeriodRecordedIn(cycleId, HONOLULU, 11, 17, 20);
    const [shown] = await readLivePeriods(cycleId);

    await CyclePeriodService.update(shown.id, { note: 'felt tired' });
    const [after] = await readLivePeriods(cycleId);

    expect(after).toMatchObject({
      startDate: localDayStartMs(new Date(YEAR, 11, 17)),
      endDate: localDayStartMs(new Date(YEAR, 11, 20)),
      note: 'felt tired',
    });
  });

  it('does not let a period recorded elsewhere overlap a new one on the same day', async () => {
    const cycleId = await newCycle();
    await storePeriodRecordedIn(cycleId, HONOLULU, 10, 19, 23);

    await expect(
      CyclePeriodService.create(cycleId, { startDate: localDayStartMs(new Date(YEAR, 10, 20)) })
    ).rejects.toMatchObject({ code: 'period_log_overlaps_existing' });
  });

  it('shows a day log recorded elsewhere on its own day', async () => {
    await newCycle();
    await primeCycleEncryption();
    const recordedAt = midnightIn(HONOLULU, 11, 19);
    const cipher = await encryptCyclePayload({
      ...blankDayLog(recordedAt),
      timezone: offsetMinutesToTimezone(HONOLULU),
      bleeding: 'medium',
      note: 'synthetic',
    });
    await database.write(() =>
      database.get<CycleDayLog>('cycle_day_logs').create((record) => {
        record.payload = cipher;
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
        record.deletedAt = null;
      })
    );
    clearCycleDtoCache();

    const [log] = await readDayLogs(await CycleRepository.dayLogs().fetch());

    expect(log.date).toBe(localDayStartMs(new Date(YEAR, 11, 19)));
  });

  it('saves a note on a day logged elsewhere onto that same day', async () => {
    await newCycle();
    await primeCycleEncryption();
    const cipher = await encryptCyclePayload({
      ...blankDayLog(midnightIn(HONOLULU, 11, 19)),
      timezone: offsetMinutesToTimezone(HONOLULU),
      bleeding: 'medium',
    });
    await database.write(() =>
      database.get<CycleDayLog>('cycle_day_logs').create((record) => {
        record.payload = cipher;
        record.createdAt = Date.now();
        record.updatedAt = Date.now();
        record.deletedAt = null;
      })
    );
    clearCycleDtoCache();

    await CycleDayLogService.save({
      ...blankDayLog(localDayStartMs(new Date(YEAR, 11, 19))),
      bleeding: 'heavy',
    });

    const logs = await readDayLogs(await CycleRepository.dayLogs().fetch());
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      date: localDayStartMs(new Date(YEAR, 11, 19)),
      bleeding: 'heavy',
    });
  });
});

import '@/database/services/__tests__/cycleTestSetup';

import { Q } from '@nozbe/watermelondb';

import { database } from '@/database/database-instance';
import type UserMetric from '@/database/models/UserMetric';
import { saveDailySteps } from '@/database/services/dailySteps';
import { localDayStartMs } from '@/utils/calendarDate';

const dayFromToday = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return localDayStartMs(date);
};

const range = () => ({ startTime: dayFromToday(-2), endTime: dayFromToday(1) });

let keepsLargerPastDays = false;

const save = (offset: number, steps: number) =>
  saveDailySteps(range(), [{ startTime: dayFromToday(offset), steps }], { keepsLargerPastDays });

async function storedSteps() {
  const rows = await database
    .get<UserMetric>('user_metrics')
    .query(Q.where('type', 'daily_steps'))
    .fetch();

  return Promise.all(rows.map(async (row) => (await row.getDecrypted()).value));
}

describe('saveDailySteps keeping the larger total of a past day', () => {
  beforeEach(() => {
    keepsLargerPastDays = true;
  });

  it('keeps the higher total of a finished day', async () => {
    await save(-1, 8000);

    const counts = await save(-1, 4200);

    expect(counts.updated).toBe(0);
    expect(await storedSteps()).toEqual([8000]);
  });

  it('lets the total of today go down', async () => {
    await save(0, 8000);
    await save(0, 4200);

    expect(await storedSteps()).toEqual([4200]);
  });

  it('replaces a finished day with a higher count', async () => {
    await save(-1, 4200);
    await save(-1, 8000);

    expect(await storedSteps()).toEqual([8000]);
  });
});

describe('saveDailySteps otherwise', () => {
  beforeEach(() => {
    keepsLargerPastDays = false;
  });

  it('replaces a finished day with a lower count', async () => {
    await save(-1, 8000);
    await save(-1, 4200);

    expect(await storedSteps()).toEqual([4200]);
  });
});

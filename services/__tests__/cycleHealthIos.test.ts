import {
  deleteObjects,
  queryCategorySamples,
  queryQuantitySamples,
  requestAuthorization,
  saveCategorySample,
  saveQuantitySample,
} from '@kingstinct/react-native-healthkit';

import { CycleRepository, readPeriods } from '@/database/repositories/CycleRepository';
import { addCalendarDays } from '@/utils/cycle/dates';
import { blankDayLog } from '@/utils/cycle/dayLog';

jest.mock('@kingstinct/react-native-healthkit', () => ({
  isHealthDataAvailableAsync: jest.fn(async () => true),
  requestAuthorization: jest.fn(async () => true),
  queryCategorySamples: jest.fn(async () => []),
  queryQuantitySamples: jest.fn(async () => []),
  saveCategorySample: jest.fn(async () => ({ uuid: 'saved' })),
  saveQuantitySample: jest.fn(async () => ({ uuid: 'saved' })),
  deleteObjects: jest.fn(async () => 0),
}));
jest.mock('@kingstinct/react-native-healthkit/types', () => ({
  CategoryValueMenstrualFlow: { none: 5, light: 2, medium: 3, heavy: 4 },
  CategoryValueNotApplicable: { notApplicable: 0 },
}));
const { readCycleHealth, writeCycleHealth } =
  jest.requireActual<typeof import('@/services/cycleHealth')>('../cycleHealth.ios.ts');
const date = new Date(2024, 0, 2);
beforeEach(() => {
  jest.clearAllMocks();
});
it('maps Apple Health temperature and flow, preserving source and ignoring owned exports', async () => {
  (queryCategorySamples as jest.Mock).mockImplementation(async (type) =>
    type === 'HKCategoryTypeIdentifierMenstrualFlow'
      ? [{ uuid: 'flow', startDate: date, value: 2, metadata: {} }]
      : []
  );
  (queryQuantitySamples as jest.Mock).mockResolvedValue([
    { uuid: 'temp', startDate: date, quantity: 36.8, metadata: {} },
    {
      uuid: 'own',
      startDate: date,
      quantity: 37,
      metadata: { HKSyncIdentifier: 'musclog-cycle-d-temperature' },
    },
  ]);
  const records = await readCycleHealth(date.getTime(), date.getTime() + 86400000);
  expect(records).toEqual([
    { id: 'flow', source: 'healthkit', kind: 'bleeding', value: 'light', date: date.getTime() },
    { id: 'temp', source: 'healthkit', kind: 'temperatureC', value: 36.8, date: date.getTime() },
  ]);
  expect(requestAuthorization).toHaveBeenCalledWith({
    toRead: expect.arrayContaining([
      'HKCategoryTypeIdentifierMenstrualFlow',
      'HKQuantityTypeIdentifierBasalBodyTemperature',
    ]),
  });
});
it('uses correct sync metadata and only reconciles its own records', async () => {
  const logs = [
    {
      ...blankDayLog(date.getTime()),
      id: 'd',
      timezone: '+00:00',
      bleeding: 'spotting' as const,
      observations: { temperatureC: 36.4 },
    },
  ];
  expect(await writeCycleHealth(logs)).toBe(2);
  expect(saveCategorySample).toHaveBeenCalledWith(
    'HKCategoryTypeIdentifierIntermenstrualBleeding',
    0,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKSyncIdentifier: 'musclog-cycle-d-spotting' })
  );
  expect(saveQuantitySample).toHaveBeenCalledWith(
    'HKQuantityTypeIdentifierBasalBodyTemperature',
    'degC',
    36.4,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKSyncIdentifier: 'musclog-cycle-d-temperature' })
  );
  expect(deleteObjects).toHaveBeenCalledWith('HKCategoryTypeIdentifierMenstrualFlow', {
    metadata: { withMetadataKey: 'HKSyncIdentifier', value: 'musclog-cycle-d-flow' },
  });
});

it('sets HKMenstrualCycleStart true only on the first day of a period and false otherwise', async () => {
  const day1 = date.getTime();
  const day2 = addCalendarDays(day1, 1);
  const day3 = addCalendarDays(day1, 2);
  const day5 = addCalendarDays(day1, 4);
  const logs = [
    { ...blankDayLog(day1), id: 'd1', timezone: '+00:00', bleeding: 'medium' as const },
    { ...blankDayLog(day2), id: 'd2', timezone: '+00:00', bleeding: 'heavy' as const },
    { ...blankDayLog(day3), id: 'd3', timezone: '+00:00', bleeding: 'none' as const },
    { ...blankDayLog(day5), id: 'd5', timezone: '+00:00', bleeding: 'light' as const },
  ];

  expect(await writeCycleHealth(logs)).toBe(4);
  expect(saveCategorySample).toHaveBeenNthCalledWith(
    1,
    'HKCategoryTypeIdentifierMenstrualFlow',
    3,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKMenstrualCycleStart: true })
  );
  expect(saveCategorySample).toHaveBeenNthCalledWith(
    2,
    'HKCategoryTypeIdentifierMenstrualFlow',
    4,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKMenstrualCycleStart: false })
  );
  expect(saveCategorySample).toHaveBeenNthCalledWith(
    3,
    'HKCategoryTypeIdentifierMenstrualFlow',
    5,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKMenstrualCycleStart: false })
  );
  expect(saveCategorySample).toHaveBeenNthCalledWith(
    4,
    'HKCategoryTypeIdentifierMenstrualFlow',
    2,
    expect.any(Date),
    expect.any(Date),
    expect.objectContaining({ HKMenstrualCycleStart: true })
  );
});

it('marks continuation days as HKMenstrualCycleStart false when period started before export window', async () => {
  const periodStart = date.getTime();
  const day2 = addCalendarDays(periodStart, 1);
  const allPeriodsSpy = jest.spyOn(CycleRepository, 'allPeriods').mockReturnValue({
    fetch: async () => [{ id: 'p1', cycleId: 'c1', payload: 'cipher', updatedAt: 1 }],
  } as never);
  const readPeriodsSpy = jest.spyOn({ readPeriods }, 'readPeriods');
  // Mock readPeriods directly on the repository module via spy if needed:
  const repoMod = jest.requireMock('@/database/repositories/CycleRepository');
  void repoMod;
  void readPeriodsSpy;

  const repo = require('@/database/repositories/CycleRepository');
  const readSpy = jest.spyOn(repo, 'readPeriods').mockResolvedValue([
    {
      id: 'p1',
      cycleId: 'c1',
      startDate: periodStart,
      endDate: addCalendarDays(periodStart, 4),
      endKind: 'logged',
      timezone: '+00:00',
      excludedFromStats: false,
      note: '',
    },
  ]);

  try {
    await writeCycleHealth([
      { ...blankDayLog(day2), id: 'd2', timezone: '+00:00', bleeding: 'light' as const },
    ]);

    expect(saveCategorySample).toHaveBeenCalledWith(
      'HKCategoryTypeIdentifierMenstrualFlow',
      2,
      expect.any(Date),
      expect.any(Date),
      expect.objectContaining({ HKMenstrualCycleStart: false })
    );
  } finally {
    allPeriodsSpy.mockRestore();
    readSpy.mockRestore();
  }
});

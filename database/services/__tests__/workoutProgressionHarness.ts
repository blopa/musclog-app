import { database } from '@/database/database-instance';
import { GymService } from '@/database/services/GymService';
import { SettingsService } from '@/database/services/SettingsService';
import { settingsGetMock } from './settingsGetMock';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: any) => ({ field, condition })),
    on: jest.fn((table: string, clauses: unknown) => ({ table, clauses })),
    eq: jest.fn((value: any) => value),
    notEq: jest.fn((value: any) => value),
    gte: jest.fn((value: any) => value),
    lt: jest.fn((value: any) => value),
    lte: jest.fn((value: any) => value),
    oneOf: jest.fn((values: any[]) => values),
    sortBy: jest.fn((field: string, direction: any) => ({ field, direction })),
    take: jest.fn((count: number) => count),
    skip: jest.fn((count: number) => count),
    desc: 'desc' as const,
    asc: 'asc' as const,
  },
}));

jest.mock('../../index', () => require('../../database-instance'));

jest.mock('../../database-instance', () => {
  const mockQuery = {
    fetch: jest.fn().mockResolvedValue([]),
    extend: jest.fn().mockReturnThis(),
  };

  const mockCollection = {
    query: jest.fn().mockReturnValue(mockQuery),
    find: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({}),
    prepareCreate: jest.fn().mockReturnValue({}),
    fetch: jest.fn().mockResolvedValue([]),
  };

  const mockCallWriter = jest.fn((work: () => unknown) => Promise.resolve(work()));
  const mockWriter = { callWriter: mockCallWriter } as any;

  return {
    database: {
      get: jest.fn().mockReturnValue(mockCollection),
      write: jest.fn((callback) => Promise.resolve(callback(mockWriter))),
      batch: jest.fn().mockResolvedValue(undefined),
      collections: {
        get: jest.fn().mockReturnValue(mockCollection),
      },
    },
    __callWriter: mockCallWriter,
  };
});

export const mockDatabase = database as jest.Mocked<typeof database>;

export const collection = (overrides: { fetch?: jest.Mock; find?: jest.Mock } = {}) => ({
  create: jest.fn().mockResolvedValue({}),
  find: overrides.find ?? jest.fn().mockResolvedValue(null),
  prepareCreate: jest.fn().mockReturnValue({}),
  query: jest.fn().mockReturnValue({
    extend: jest.fn().mockReturnThis(),
    fetch: overrides.fetch ?? jest.fn().mockResolvedValue([]),
  }),
});

export function resetProgressionDatabase() {
  jest.clearAllMocks();
  mockDatabase.get.mockReset();
  mockDatabase.get.mockReturnValue(collection() as any);
}

export function installProgressionDefaults() {
  jest
    .spyOn(SettingsService, 'get')
    .mockImplementation(settingsGetMock({ workoutAutonomy: 'suggest' }));
  jest.spyOn(SettingsService, 'getProgressionMode').mockResolvedValue('weight_first');
  jest.spyOn(SettingsService, 'getUnits').mockResolvedValue('metric');
  jest.spyOn(GymService, 'getActiveGym').mockResolvedValue(null);
}

export const planned = (id: string, fields: Record<string, unknown> = {}) => {
  const row: any = {
    id,
    logExerciseId: 'le-bench',
    weight: 60,
    reps: 8,
    setOrder: 1,
    completionStatus: 'planned',
    setType: 'normal',
    adjustmentJson: undefined,
    deletedAt: null,
    ...fields,
  };
  row.prepareUpdate = jest.fn((updater: (draft: any) => void) => {
    updater(row);
    return row;
  });
  return row;
};

export const bench = { id: 'bench', equipmentType: 'barbell', mechanicType: 'compound' };

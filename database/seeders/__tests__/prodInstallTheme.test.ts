import AsyncStorage from '@react-native-async-storage/async-storage';

import { markDbReady } from '@/database/dbReady';
import { seedProductionData } from '@/database/seeders/prod';
import { persistInstallTheme, persistNewInstallLook } from '@/services/installTheme';

const mockHasOldDatabase = jest.fn(async () => false);

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => 'true'),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    get: jest.fn(() => ({ query: () => ({ fetchCount: async () => 0 }) })),
    write: jest.fn(async (work: () => unknown) => work()),
    unsafeResetDatabase: jest.fn(async () => undefined),
  },
}));
jest.mock('@/database/dbReady', () => ({ markDbReady: jest.fn() }));
jest.mock('@/database/asyncStorageReset', () => ({ clearAppAsyncStorage: jest.fn() }));
jest.mock('@/database/services/MigrationService', () => ({
  MigrationService: jest.fn(() => ({
    checkOldDatabaseExists: mockHasOldDatabase,
    migrateAll: jest.fn(async () => ({ success: true })),
  })),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: new Proxy(
    {},
    { get: () => jest.fn(async () => undefined) as unknown as () => Promise<void> }
  ),
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { getAllPortions: jest.fn(async () => [{}]) },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getAllFoods: jest.fn(async () => [{ externalId: 'seeded' }]) },
}));
jest.mock('@/database/services/ChatService', () => ({
  ChatService: { getAllMessages: jest.fn(async () => [{}]) },
}));
jest.mock('@/database/services/MuscleService', () => ({
  MuscleService: { seedMuscles: jest.fn(async () => new Map()) },
}));
jest.mock('@/database/services/AppExerciseCatalogueService', () => ({
  AppExerciseCatalogueService: { sync: jest.fn(async () => ({ exercisesCreated: 0 })) },
}));
jest.mock('@/utils/encryption', () => ({ getEncryptionKey: jest.fn(async () => 'key') }));
jest.mock('@/services/installTheme', () => ({
  persistInstallTheme: jest.fn(async () => undefined),
  persistNewInstallLook: jest.fn(async () => undefined),
}));

const orderOf = (mock: unknown) => jest.mocked(mock as jest.Mock).mock.invocationCallOrder[0];

describe('seeding and the install theme', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AsyncStorage.getItem).mockResolvedValue('true');
    mockHasOldDatabase.mockResolvedValue(false);
  });

  it('writes the install theme before the database is announced as ready', async () => {
    await seedProductionData();

    expect(persistInstallTheme).toHaveBeenCalledTimes(1);
    expect(orderOf(persistInstallTheme)).toBeLessThan(orderOf(markDbReady));
  });

  it('never gives an already seeded install the new look', async () => {
    await seedProductionData();

    expect(persistNewInstallLook).not.toHaveBeenCalled();
  });

  it('gives a new install the new look, after any install theme', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);

    await seedProductionData();

    expect(persistNewInstallLook).toHaveBeenCalledTimes(1);
    expect(orderOf(persistInstallTheme)).toBeLessThan(orderOf(persistNewInstallLook));
    expect(orderOf(persistNewInstallLook)).toBeLessThan(orderOf(markDbReady));
  });

  it('keeps the old look for someone upgrading from 1.x', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    mockHasOldDatabase.mockResolvedValue(true);

    await seedProductionData();

    expect(persistNewInstallLook).not.toHaveBeenCalled();
    expect(markDbReady).toHaveBeenCalled();
  });
});

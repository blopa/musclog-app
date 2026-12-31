import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';

import { SETTINGS } from '@/constants/settingDefinitions';
import { database } from '@/database/database-instance';
import { markDbReady } from '@/database/dbReady';
import { waitForWebDatabaseIdle } from '@/database/flushWebDatabase';
import { seedProductionData } from '@/database/seeders/prod';
import { persistInstallTheme } from '@/services/installTheme';

const mockHasOldDatabase = jest.fn(async () => false);
const mockSetSetting = jest.fn(async () => undefined);
const mockSetLanguage = jest.fn(async () => undefined);

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(() => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US' }]),
}));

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
jest.mock('@/database/flushWebDatabase', () => ({
  waitForWebDatabaseIdle: jest.fn(async () => undefined),
}));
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
    {
      get: (_, name) => {
        if (name === 'setLanguage') {
          return mockSetLanguage;
        }

        return name === 'set'
          ? (...args: []) => mockSetSetting(...args)
          : (jest.fn(async () => undefined) as unknown as () => Promise<void>);
      },
    }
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
}));

const orderOf = (mock: unknown) => jest.mocked(mock as jest.Mock).mock.invocationCallOrder[0];

describe('seeding and the install theme', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AsyncStorage.getItem).mockResolvedValue('true');
    mockHasOldDatabase.mockResolvedValue(false);
  });

  it('checks for a referrer without applying fresh defaults to a seeded install', async () => {
    await seedProductionData();

    expect(persistInstallTheme).toHaveBeenCalledTimes(1);
    expect(persistInstallTheme).toHaveBeenCalledWith({ freshInstall: false });
    expect(orderOf(persistInstallTheme)).toBeLessThan(orderOf(markDbReady));
  });

  it('lets a running web save finish before it resets the database', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);

    await seedProductionData();

    expect(waitForWebDatabaseIdle).toHaveBeenCalledTimes(1);
    expect(orderOf(waitForWebDatabaseIdle)).toBeLessThan(orderOf(database.unsafeResetDatabase));
  });

  it('persists the fresh install appearance once before announcing the database is ready', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);

    await seedProductionData();

    expect(persistInstallTheme).toHaveBeenCalledTimes(1);
    expect(persistInstallTheme).toHaveBeenCalledWith({ freshInstall: true });
    expect(orderOf(persistInstallTheme)).toBeLessThan(orderOf(markDbReady));
  });

  it('keeps the old look for someone upgrading from 1.x', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    mockHasOldDatabase.mockResolvedValue(true);

    await seedProductionData();

    expect(persistInstallTheme).toHaveBeenCalledWith({ freshInstall: false });
    expect(markDbReady).toHaveBeenCalled();
  });

  it('saves the Simplified Chinese app locale on a fresh install with a zh-Hans device', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    const [device] = getLocales();
    jest.mocked(getLocales).mockReturnValueOnce([{ ...device, languageTag: 'zh-Hans-CN' }, device]);

    await seedProductionData();

    expect(mockSetLanguage).toHaveBeenCalledWith('zh-CN');
  });

  it('turns the all-in-one camera on for a fresh install', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);

    await seedProductionData();

    expect(mockSetSetting).toHaveBeenCalledWith(SETTINGS.allInOneCamera, true);
  });

  it.each([
    ['a seeded install', 'true', false],
    ['someone upgrading from 1.x', null, true],
  ])('leaves the camera alone for %s', async (_, seeded, hasOldDatabase) => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(seeded);
    mockHasOldDatabase.mockResolvedValue(hasOldDatabase);

    await seedProductionData();

    expect(mockSetSetting).not.toHaveBeenCalledWith(SETTINGS.allInOneCamera, expect.anything());
  });
});

jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
import AsyncStorage from '@react-native-async-storage/async-storage';

import { restoreDatabase } from '@/database/importDb';
import { createPreRestoreBackup } from '@/database/preMigrationBackup';

const askToContinue = jest.fn(async () => false);

const mockUnsafeResetDatabase = jest.fn(async () => {});
const mockBatch = jest.fn(async () => {});

jest.mock('@/database/database-instance', () => ({
  database: {
    adapter: {},
    batch: (...args: unknown[]) => mockBatch(...args),
    get: () => ({
      prepareCreate: (build: (record: Record<string, unknown>) => void) => {
        const record: Record<string, unknown> = { _raw: {} };
        build(record);
        return record;
      },
      query: () => ({ fetch: async () => [] }),
    }),
    unsafeResetDatabase: () => mockUnsafeResetDatabase(),
    write: async (work: () => Promise<void>) => work(),
  },
}));

jest.mock('@/database/prepareLocalCreateFromRaw', () => ({
  prepareLocalCreateFromRaw: jest.fn(() => ({})),
}));
jest.mock('@/database/preMigrationBackup', () => ({
  createPreRestoreBackup: jest.fn(async () => {}),
}));
jest.mock('@/database/dbDurability', () => ({ updateNutritionLogCountBaseline: jest.fn() }));
jest.mock('@/database/dbReady', () => ({ waitForBootMigrations: jest.fn(async () => {}) }));
jest.mock('@/database/services/AppExerciseCatalogueService', () => ({
  AppExerciseCatalogueService: { sync: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { backfillExerciseSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/FoodPortionService', () => ({
  FoodPortionService: { backfillPortionSources: jest.fn(async () => {}) },
}));
jest.mock('@/database/services/MuscleService', () => ({
  MuscleService: {
    backfillExerciseMuscles: jest.fn(async () => {}),
    seedMuscles: jest.fn(async () => ({})),
  },
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { set: jest.fn(async () => {}) },
}));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn(async () => {}) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/musclogGatewayAvailability', () => ({
  isMusclogGatewayAvailable: () => true,
}));

const DUMP = JSON.stringify({
  _async_storage_: {
    currentUserSyncId: 'imported-user',
    onboardingCompleted: 'true',
    seeding_complete: 'true',
  },
  _exportPlatform: 'android',
  _exportVersion: 26,
  users: [],
});

async function storedKeys(): Promise<string[]> {
  return [...(await AsyncStorage.getAllKeys())].sort();
}

describe('restoreDatabase AsyncStorage ordering', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }

    await AsyncStorage.multiSet([
      ['currentUserSyncId', 'local-user'],
      ['onboardingCompleted', 'true'],
      ['seeding_complete', 'true'],
      ['staleLocalKey', 'stale'],
    ]);
  });

  it('takes the pre-restore backup while AsyncStorage still holds the live state', async () => {
    let keysAtBackup: string[] = [];
    jest.mocked(createPreRestoreBackup).mockImplementation(async () => {
      keysAtBackup = await storedKeys();
    });

    await restoreDatabase(DUMP, { askToContinue });

    expect(keysAtBackup).toContain('onboardingCompleted');
    expect(keysAtBackup).toContain('seeding_complete');
  });

  it('leaves onboarding and seeding metadata intact when the restore fails mid-way', async () => {
    mockBatch.mockRejectedValueOnce(new Error('restore blew up'));

    await expect(restoreDatabase(DUMP, { askToContinue })).rejects.toThrow('restore blew up');

    expect(await AsyncStorage.getItem('onboardingCompleted')).toBe('true');
    expect(await AsyncStorage.getItem('seeding_complete')).toBe('true');
  });

  it('wipes nothing when the pre-restore backup cannot be made', async () => {
    jest.mocked(createPreRestoreBackup).mockRejectedValueOnce(new Error('disk full'));

    await expect(restoreDatabase(DUMP, { askToContinue })).rejects.toThrow('disk full');

    expect(mockUnsafeResetDatabase).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('local-user');
  });

  it('swaps the snapshot in and prunes keys the backup does not carry', async () => {
    await restoreDatabase(DUMP, { askToContinue });

    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('imported-user');
    expect(await storedKeys()).toEqual([
      'currentUserSyncId',
      'onboardingCompleted',
      'seeding_complete',
    ]);
  });
});

describe('restoreDatabase and the local backup list', () => {
  const LIST_KEY = 'pre_migration_backups_v1';
  const LIVE_LIST = JSON.stringify([{ uri: 'file:///live-pre-restore.json' }]);
  const OLD_LIST = JSON.stringify([{ uri: 'file:///old-export.db' }]);

  beforeEach(async () => {
    jest.clearAllMocks();
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }

    await AsyncStorage.setItem(LIST_KEY, LIVE_LIST);
  });

  it('keeps the live list when the backup carries none', async () => {
    await restoreDatabase(DUMP, { askToContinue });

    expect(await AsyncStorage.getItem(LIST_KEY)).toBe(LIVE_LIST);
  });

  it('keeps the live list over one an older export carried', async () => {
    await restoreDatabase(
      JSON.stringify({
        ...JSON.parse(DUMP),
        _async_storage_: { ...JSON.parse(DUMP)._async_storage_, [LIST_KEY]: OLD_LIST },
      }),
      { askToContinue }
    );

    expect(await AsyncStorage.getItem(LIST_KEY)).toBe(LIVE_LIST);
  });
});

describe('restoreDatabase and the supporter record', () => {
  const SUPPORTER_KEY = 'supporterDeviceState';
  const LOCAL_SUPPORTER = JSON.stringify({ owned: true, products: ['musclog_supporter_small'] });
  const FOREIGN_SUPPORTER = JSON.stringify({ owned: true, products: ['musclog_supporter_large'] });

  beforeEach(async () => {
    jest.clearAllMocks();
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }

    await AsyncStorage.multiSet([
      ['currentUserSyncId', 'local-user'],
      ['onboardingCompleted', 'true'],
      ['seeding_complete', 'true'],
      [SUPPORTER_KEY, LOCAL_SUPPORTER],
    ]);
  });

  it('does not write a supporter record carried by the backup, and keeps the local one', async () => {
    const dump = JSON.stringify({
      _async_storage_: {
        currentUserSyncId: 'imported-user',
        onboardingCompleted: 'true',
        seeding_complete: 'true',
        [SUPPORTER_KEY]: FOREIGN_SUPPORTER,
      },
      _exportPlatform: 'android',
      _exportVersion: 26,
      users: [],
    });

    await restoreDatabase(dump, { askToContinue });

    expect(await AsyncStorage.getItem(SUPPORTER_KEY)).toBe(LOCAL_SUPPORTER);
    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('imported-user');
  });
});

describe('restoreDatabase and ASYNC_STORAGE_EXCLUDED_KEYS', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }

    await AsyncStorage.multiSet([
      ['currentUserSyncId', 'local-user'],
      ['encryptionKey', 'local-secret-key'],
      ['premiumDeviceState', '{"active":true}'],
    ]);
  });

  it('does not overwrite excluded device-local keys carried in _async_storage_', async () => {
    const dump = JSON.stringify({
      _async_storage_: {
        currentUserSyncId: 'imported-user',
        encryptionKey: 'backup-attacker-key',
        premiumDeviceState: '{"active":false}',
      },
      _exportPlatform: 'android',
      _exportVersion: 26,
      users: [],
    });

    await restoreDatabase(dump, { askToContinue });

    expect(await AsyncStorage.getItem('encryptionKey')).toBe('local-secret-key');
    expect(await AsyncStorage.getItem('premiumDeviceState')).toBe('{"active":true}');
    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('imported-user');
  });
});

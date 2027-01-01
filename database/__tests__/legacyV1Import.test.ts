import { SETTINGS } from '@/constants/settingDefinitions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openDatabaseAsync } from 'expo-sqlite';

import { createPreRestoreBackup } from '@/database/preMigrationBackup';
import { restoreDatabase } from '@/database/importDb';
import { restoreLegacyV1Database } from '@/database/legacyV1Import';
import { seedDatabaseContents } from '@/database/seeders/prod';
import { MigrationService } from '@/database/services/MigrationService';
import { SettingsService } from '@/database/services/SettingsService';
import { reloadApp } from '@/utils/app';

const askToContinue = jest.fn(async () => false);

const mockSteps: string[] = [];
const mockSourceSql: string[] = [];

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({
    closeAsync: jest.fn(async () => {
      mockSteps.push('close source');
    }),
    execAsync: jest.fn(async (sql: string) => {
      mockSourceSql.push(sql);
    }),
    prepareAsync: jest.fn(async (sql: string) => ({
      executeAsync: jest.fn(async () => {
        mockSourceSql.push(sql);
      }),
      finalizeAsync: jest.fn(async () => {}),
    })),
    withTransactionAsync: async (task: () => Promise<void>) => {
      await task();
      mockSteps.push('load source');
    },
  })),
}));
jest.mock('@/database/database-instance', () => ({
  database: {
    get: () => ({
      query: () => ({ fetch: async () => [{ syncId: 'migrated-user' }] }),
    }),
    unsafeResetDatabase: jest.fn(async () => {
      mockSteps.push('reset');
    }),
    write: async (work: () => Promise<void>) => work(),
  },
}));
jest.mock('@/database/seeders/prod', () => ({
  seedDatabaseContents: jest.fn(async () => {
    mockSteps.push('seed + migrate');
    return { success: true };
  }),
}));
jest.mock('@/database/services/MigrationService', () => ({
  MigrationService: jest.fn(),
}));
jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: {
    get: require('@/database/services/__tests__/settingsGetMock').settingsGetMock({
      units: 'imperial',
      language: 'pt-BR',
    }),
    set: jest.fn(async () => {}),
  },
}));
jest.mock('@/database/preMigrationBackup', () => ({
  createPreRestoreBackup: jest.fn(async () => {
    mockSteps.push('backup');
  }),
}));
jest.mock('@/database/dbReady', () => ({
  waitForBootMigrations: jest.fn(async () => {
    mockSteps.push('wait for boot migrations');
  }),
}));
jest.mock('@/services/cloud/leaveCloud', () => ({
  leaveCloud: jest.fn(async () => {
    mockSteps.push('leave cloud');
  }),
}));
jest.mock('@/database/dbDurability', () => ({ updateNutritionLogCountBaseline: jest.fn() }));
jest.mock('@/database/backupFile', () => ({ readBackup: jest.fn() }));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));
jest.mock('@/utils/app', () => ({ reloadApp: jest.fn(async () => {}) }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const LEGACY_DUMP = {
  Exercise: [{ id: 1, name: 'Squat' }],
  User: [{ id: 1, name: 'Ana' }],
};

describe('restoreLegacyV1Database', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockSteps.length = 0;
    mockSourceSql.length = 0;
    const keys = await AsyncStorage.getAllKeys();
    if (keys.length > 0) {
      await AsyncStorage.multiRemove([...keys]);
    }

    await AsyncStorage.multiSet([
      ['currentUserSyncId', 'local-user'],
      ['onboardingCompleted', 'true'],
    ]);
  });

  it('loads the backup, backs up, leaves Cloud, then resets and migrates', async () => {
    await restoreLegacyV1Database(LEGACY_DUMP);

    expect(mockSteps).toEqual([
      'load source',
      'wait for boot migrations',
      'backup',
      'leave cloud',
      'reset',
      'seed + migrate',
      'close source',
    ]);
    expect(mockSourceSql).toContain('CREATE TABLE "Exercise" ("id", "deletedAt", "name");');
    expect(MigrationService).toHaveBeenCalledWith(
      expect.objectContaining({ valuesEncrypted: false })
    );
    expect(reloadApp).toHaveBeenCalled();
  });

  it('selects the migrated user and keeps the device units and language', async () => {
    await restoreLegacyV1Database(LEGACY_DUMP);

    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('migrated-user');
    expect(await AsyncStorage.getItem('onboardingCompleted')).toBe('true');
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.units, 'imperial');
    expect(SettingsService.set).toHaveBeenCalledWith(SETTINGS.language, 'pt-BR');
  });

  it('fails loudly when the migration fails, without selecting a user or reloading', async () => {
    jest
      .mocked(seedDatabaseContents)
      .mockResolvedValueOnce({ error: 'bad rows', success: false } as never);

    await expect(restoreLegacyV1Database(LEGACY_DUMP)).rejects.toThrow('bad rows');

    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('local-user');
    expect(mockSteps).toContain('close source');
    expect(reloadApp).not.toHaveBeenCalled();
  });
});

describe('restoreDatabase with a 1.x backup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSteps.length = 0;
  });

  it('routes it to the 1.x import instead of the 2.0 validation', async () => {
    const { readBackup } = jest.requireMock('@/database/backupFile');

    await expect(restoreDatabase(JSON.stringify(LEGACY_DUMP), { askToContinue })).resolves.toBe(
      true
    );

    expect(readBackup).not.toHaveBeenCalled();
    expect(askToContinue).not.toHaveBeenCalled();
    expect(openDatabaseAsync).toHaveBeenCalledWith(':memory:');
    expect(createPreRestoreBackup).toHaveBeenCalled();
  });

  it('opens a passphrase-protected 1.x backup', async () => {
    const { encrypt } = jest.requireActual('@/utils/encryption');
    const encrypted = await encrypt(JSON.stringify(LEGACY_DUMP), 'hunter2');

    await restoreDatabase(encrypted, { decryptionPhrase: 'hunter2', askToContinue });

    expect(openDatabaseAsync).toHaveBeenCalledWith(':memory:');
  });
});

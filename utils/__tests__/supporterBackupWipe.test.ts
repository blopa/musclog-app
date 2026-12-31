import AsyncStorage from '@react-native-async-storage/async-storage';
import fs from 'fs';
import path from 'path';

import {
  ASYNC_STORAGE_EXCLUDED_KEYS,
  ASYNC_STORAGE_NEVER_RESTORED_KEYS,
} from '@/constants/exportImport';
import { SUPPORTER_DEVICE_STATE } from '@/constants/misc';
import { captureAsyncStorageDump } from '@/database/asyncStorageBackup';
import { database } from '@/database/database-instance';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { clearAllAppData } from '@/utils/clearAppData';

const root = path.resolve(__dirname, '../..');

const mockReloadApp = jest.fn(async () => {});
const mockResetWidgets = jest.fn(async () => {});

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: 'file:///documents/',
  readDirectoryAsync: jest.fn(async () => []),
  deleteAsync: jest.fn(async () => {}),
}));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/database/database-instance', () => ({
  database: {
    write: async (work: () => Promise<void>) => work(),
    unsafeResetDatabase: jest.fn(async () => {}),
  },
}));
jest.mock('@/services/cloud/leaveCloud', () => ({ leaveCloud: jest.fn(async () => {}) }));
jest.mock('@/database/dbReady', () => ({ waitForBootMigrations: jest.fn(async () => {}) }));
jest.mock('@/utils/app', () => ({ reloadApp: () => mockReloadApp() }));
jest.mock('@/utils/encryptionKeyStorage', () => ({
  deleteStoredEncryptionKey: jest.fn(async () => {}),
}));
jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: () => mockResetWidgets() }));

describe('backup exclusions', () => {
  it('the supporter record is excluded from exports and never restored from a file', () => {
    expect(SUPPORTER_DEVICE_STATE).toBe('supporterDeviceState');
    expect(ASYNC_STORAGE_EXCLUDED_KEYS.has(SUPPORTER_DEVICE_STATE)).toBe(true);
    expect(ASYNC_STORAGE_NEVER_RESTORED_KEYS.has(SUPPORTER_DEVICE_STATE)).toBe(true);
  });

  it('captureAsyncStorageDump leaves the supporter record out of an export', async () => {
    await AsyncStorage.multiSet([
      [SUPPORTER_DEVICE_STATE, JSON.stringify({ owned: true, products: [] })],
      ['settingsLanguage', 'en'],
    ]);

    const dump = await captureAsyncStorageDump();

    expect(dump).not.toHaveProperty(SUPPORTER_DEVICE_STATE);
    expect(dump).toHaveProperty('settingsLanguage', 'en');
  });
});

describe('clearAllAppData keeps the supporter record', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.removeItem(SUPPORTER_DEVICE_STATE);
  });

  it('writes the stored value back after clearing storage and reloads', async () => {
    const value = JSON.stringify({ owned: true, products: ['musclog_supporter_large'] });
    await AsyncStorage.setItem(SUPPORTER_DEVICE_STATE, value);
    const clear = jest.spyOn(AsyncStorage, 'clear');

    await clearAllAppData();

    expect(clear).toHaveBeenCalled();
    expect(await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE)).toBe(value);
    expect(mockResetWidgets).toHaveBeenCalled();
    expect(mockReloadApp).toHaveBeenCalled();
  });

  it('writes nothing for the supporter record when there was none', async () => {
    const write = jest.spyOn(AsyncStorage, 'setItem');
    write.mockClear();

    await clearAllAppData();

    const supporterWrites = write.mock.calls.filter(([key]) => key === SUPPORTER_DEVICE_STATE);
    expect(supporterWrites).toHaveLength(0);
    expect(await AsyncStorage.getItem(SUPPORTER_DEVICE_STATE)).toBeNull();
  });
});

describe('clearAllAppData and Cloud', () => {
  it('leaves Cloud before wiping the database', async () => {
    jest.clearAllMocks();

    await clearAllAppData();

    expect(leaveCloud).toHaveBeenCalledTimes(1);
    expect(jest.mocked(leaveCloud).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(database.unsafeResetDatabase).mock.invocationCallOrder[0]
    );
  });
});

describe('reseed keeps the supporter record', () => {
  it('passes the supporter key to clearAppAsyncStorage in database/seeders/prod.ts', () => {
    const source = fs.readFileSync(path.join(root, 'database/seeders/prod.ts'), 'utf8');

    expect(source).toContain(
      'clearAppAsyncStorage([ENCRYPTION_KEY, SUPPORTER_DEVICE_STATE, INSTALL_THEME_KEY])'
    );
  });
});

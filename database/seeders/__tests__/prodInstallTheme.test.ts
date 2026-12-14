import AsyncStorage from '@react-native-async-storage/async-storage';

import { markDbReady } from '@/database/dbReady';
import { seedProductionData } from '@/database/seeders/prod';
import { persistInstallTheme } from '@/services/installTheme';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => 'true'),
  setItem: jest.fn(async () => undefined),
}));

jest.mock('@/database/database-instance', () => ({ database: { get: jest.fn() } }));
jest.mock('@/database/dbReady', () => ({ markDbReady: jest.fn() }));
jest.mock('@/services/installTheme', () => ({
  persistInstallTheme: jest.fn(async () => undefined),
}));

describe('seeding and the install theme', () => {
  it('writes the install theme before the database is announced as ready', async () => {
    await seedProductionData();

    expect(AsyncStorage.getItem).toHaveBeenCalled();
    expect(persistInstallTheme).toHaveBeenCalledTimes(1);
    expect(jest.mocked(persistInstallTheme).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(markDbReady).mock.invocationCallOrder[0]
    );
  });
});

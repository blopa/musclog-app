const order: string[] = [];

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  clear: jest.fn(async () => {
    order.push('storage-cleared');
  }),
}));

jest.mock('@/database/dbReady', () => ({
  waitForDbReady: jest.fn(async () => undefined),
  waitForBootMigrations: jest.fn(async () => undefined),
}));

jest.mock('@/database/database-instance', () => ({
  database: {
    write: jest.fn(async (work: () => Promise<void>) => work()),
    unsafeResetDatabase: jest.fn(async () => {
      order.push('reset');
    }),
    get: jest.fn(() => ({ query: () => ({ fetchCount: async () => 0 }) })),
  },
}));

jest.mock('@/services/installTheme', () => ({
  persistInstallTheme: jest.fn(async () => {
    order.push('install-theme');
    throw new Error('stop-after-install-theme');
  }),
}));

import { seedDevData } from '@/database/seeders/dev';
import { persistInstallTheme } from '@/services/installTheme';

describe('seedDevData install look', () => {
  beforeEach(() => {
    order.length = 0;
    jest.mocked(persistInstallTheme).mockClear();
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('applies the new-install look once the reset has wiped the stored theme', async () => {
    await seedDevData().catch(() => {});

    expect(persistInstallTheme).toHaveBeenCalledTimes(1);
    expect(persistInstallTheme).toHaveBeenCalledWith({ freshInstall: true });
    expect(order).toEqual(['reset', 'storage-cleared', 'install-theme']);
  });

  it('leaves the stored theme alone when it keeps the existing data', async () => {
    await seedDevData({ clear: false }).catch(() => {});

    expect(persistInstallTheme).not.toHaveBeenCalled();
  });
});

import { Platform } from 'react-native';

import { database } from '@/database/database-instance';
import { flushWebDatabase, waitForWebDatabaseIdle } from '@/database/flushWebDatabase';

jest.mock('@/database/database-instance', () => ({ database: { adapter: {} } }));

const mockDatabase = database as unknown as { adapter: unknown };
const originalOs = Platform.OS;

afterEach(() => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOs });
  mockDatabase.adapter = {};
});

describe('flushWebDatabase', () => {
  it('asks LokiJS to persist and waits for it on web', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const order: string[] = [];
    const saveDatabase = jest.fn((callback: () => void) => {
      order.push('saveDatabase');
      setTimeout(() => {
        order.push('saved');
        callback();
      }, 0);
    });
    mockDatabase.adapter = { underlyingAdapter: { _driver: { loki: { saveDatabase } } } };

    await flushWebDatabase();
    order.push('resolved');

    expect(saveDatabase).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['saveDatabase', 'saved', 'resolved']);
  });

  it('reads the driver straight from the adapter when there is no underlying adapter', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const saveDatabase = jest.fn((callback: () => void) => callback());
    mockDatabase.adapter = { _driver: { loki: { saveDatabase } } };

    await flushWebDatabase();

    expect(saveDatabase).toHaveBeenCalledTimes(1);
  });

  it('does nothing on a phone', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    const saveDatabase = jest.fn((callback: () => void) => callback());
    mockDatabase.adapter = { underlyingAdapter: { _driver: { loki: { saveDatabase } } } };

    await flushWebDatabase();

    expect(saveDatabase).not.toHaveBeenCalled();
  });

  it('resolves when web has no LokiJS driver to flush', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });

    await expect(flushWebDatabase()).resolves.toBeUndefined();
  });
});

describe('waitForWebDatabaseIdle', () => {
  it('stops autosave and waits until the IndexedDB adapter finishes its operation', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const persistenceAdapter = { operationInProgress: true };
    const autosaveDisable = jest.fn();
    mockDatabase.adapter = {
      underlyingAdapter: {
        _driver: { loki: { saveDatabase: jest.fn(), autosaveDisable, persistenceAdapter } },
      },
    };
    setTimeout(() => {
      persistenceAdapter.operationInProgress = false;
    }, 80);

    const startedAt = Date.now();
    await waitForWebDatabaseIdle();

    expect(autosaveDisable).toHaveBeenCalledTimes(1);
    expect(persistenceAdapter.operationInProgress).toBe(false);
    expect(Date.now() - startedAt).toBeGreaterThanOrEqual(50);
  });

  it('gives up after the timeout instead of waiting forever', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    mockDatabase.adapter = {
      underlyingAdapter: {
        _driver: {
          loki: { saveDatabase: jest.fn(), persistenceAdapter: { operationInProgress: true } },
        },
      },
    };

    await expect(waitForWebDatabaseIdle(60)).resolves.toBeUndefined();
  });

  it('returns at once when nothing is running or on a phone', async () => {
    const autosaveDisable = jest.fn();
    mockDatabase.adapter = {
      underlyingAdapter: {
        _driver: {
          loki: { saveDatabase: jest.fn(), autosaveDisable, persistenceAdapter: {} },
        },
      },
    };
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    await waitForWebDatabaseIdle();
    expect(autosaveDisable).not.toHaveBeenCalled();

    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    await waitForWebDatabaseIdle();
    expect(autosaveDisable).toHaveBeenCalledTimes(1);
  });
});

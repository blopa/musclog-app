jest.mock('@/widgets/resetWidgets', () => ({ resetWidgets: jest.fn(async () => {}) }));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { database } from '@/database/database-instance';
import { restoreDatabase } from '@/database/importDb';
import { createPreRestoreBackup } from '@/database/preMigrationBackup';
import { leaveCloud } from '@/services/cloud/leaveCloud';
import { reloadApp } from '@/utils/app';
import { goodRow } from '@/utils/rows/__tests__/wholeDatabase';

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

jest.mock('@/services/cloud/leaveCloud', () => ({ leaveCloud: jest.fn(async () => {}) }));
jest.mock('@/database/prepareLocalCreateFromRaw', () => ({
  prepareLocalCreateFromRaw: jest.fn((_: unknown, raw: unknown) => ({ _raw: raw })),
}));
jest.mock('@/database/preMigrationBackup', () => ({
  createPreRestoreBackup: jest.fn(async () => {}),
}));
jest.mock('@/database/dbDurability', () => ({ updateNutritionLogCountBaseline: jest.fn() }));
jest.mock('@/database/dbReady', () => ({ waitForBootMigrations: jest.fn(async () => {}) }));
jest.mock('@/database/encryptionHelpers', () => ({
  decryptNutritionLogSnapshotRow: jest.fn(),
  encryptNutritionLogSnapshot: jest.fn(async () => ({
    loggedCalories: 'enc-cal',
    loggedCarbs: 'enc-carbs',
    loggedFat: 'enc-fat',
    loggedFiber: 'enc-fiber',
    loggedFoodName: 'enc-name',
    loggedMicrosJson: '',
    loggedProtein: 'enc-prot',
  })),
  encryptOptionalString: jest.fn(async () => ''),
  encryptUserMetricFields: jest.fn(),
  readPlainNutritionLogSnapshotRow: jest.fn(() => ({
    loggedCalories: 100,
    loggedCarbs: 10,
    loggedFat: 2,
    loggedFiber: 1,
    loggedFoodName: 'Milk',
    loggedProtein: 8,
  })),
  readSavedForLaterGroupNote: jest.fn(async () => ''),
}));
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

describe('restoreDatabase fixes', () => {
  const originalPlatformOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    (database as any).adapter = {};
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalPlatformOs });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalPlatformOs });
  });

  it('preserves entered_unit and entered_amount when restoring nutrition_logs', async () => {
    const dump = JSON.stringify({
      _exportPlatform: 'android',
      _exportVersion: 26,
      nutrition_logs: [
        goodRow('nutrition_logs', {
          amount: 250,
          created_at: 1000,
          date: 2000,
          entered_amount: 1,
          entered_unit: 'cup',
          food_id: 'food-1',
          id: 'log-1',
          logged_calories: 120,
          logged_carbs: 12,
          logged_fat: 5,
          logged_fiber: 0,
          logged_food_name: 'Milk',
          logged_protein: 8,
          type: 'breakfast',
          updated_at: 1000,
        }),
        goodRow('nutrition_logs', {
          amount: 100,
          created_at: 1000,
          date: 2000,
          food_id: 'food-2',
          id: 'log-2',
          logged_calories: 50,
          logged_carbs: 10,
          logged_fat: 0,
          logged_fiber: 2,
          logged_food_name: 'Apple',
          logged_protein: 0,
          type: 'snack',
          updated_at: 1000,
        }),
      ],
    });

    await restoreDatabase(dump, { askToContinue });

    expect(askToContinue).not.toHaveBeenCalled();

    const batched = mockBatch.mock.calls[0]?.[0] as Record<string, unknown>[];
    const log1 = batched.find((rec) => (rec._raw as { id?: string }).id === 'log-1');
    const log2 = batched.find((rec) => (rec._raw as { id?: string }).id === 'log-2');

    expect(log1?._raw).toMatchObject({
      entered_amount: 1,
      entered_unit: 'cup',
      logged_calories: 'enc-cal',
      logged_food_name: 'enc-name',
    });
    expect(log2?._raw).not.toHaveProperty('entered_amount');
    expect(log2?._raw).not.toHaveProperty('entered_unit');
  });

  it('flushes LokiJS via underlyingAdapter._driver.loki on web before reloadApp', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const callOrder: string[] = [];
    const saveDatabase = jest.fn((cb: () => void) => {
      callOrder.push('saveDatabase');
      cb();
    });
    jest.mocked(reloadApp).mockImplementation(async () => {
      callOrder.push('reloadApp');
    });
    (database as any).adapter = {
      underlyingAdapter: {
        _driver: {
          loki: { saveDatabase },
        },
      },
    };

    const dump = JSON.stringify({
      _exportPlatform: 'web',
      _exportVersion: 26,
      users: [],
    });

    await restoreDatabase(dump, { askToContinue });

    expect(saveDatabase).toHaveBeenCalledTimes(1);
    expect(callOrder).toEqual(['saveDatabase', 'reloadApp']);
  });

  it('leaves Cloud before wiping the database, so an old backup cannot overwrite newer data', async () => {
    await restoreDatabase(
      JSON.stringify({ _exportPlatform: 'android', _exportVersion: 26, users: [] }),
      { askToContinue }
    );

    expect(leaveCloud).toHaveBeenCalledTimes(1);
    expect(jest.mocked(leaveCloud).mock.invocationCallOrder[0]).toBeLessThan(
      mockUnsafeResetDatabase.mock.invocationCallOrder[0]
    );
  });
});

const DAMAGED_DUMP = JSON.stringify({
  _async_storage_: { currentUserSyncId: 'imported-user' },
  _exportPlatform: 'android',
  _exportVersion: 26,
  notes: [goodRow('notes', { id: 'good' }), goodRow('notes', { id: 'bad', body: 5 })],
});

describe('restoreDatabase with a damaged backup', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    (database as any).adapter = {};
    await AsyncStorage.clear();
    await AsyncStorage.setItem('currentUserSyncId', 'local-user');
  });

  it('changes nothing when the person declines', async () => {
    const decline = jest.fn(async () => false);

    await expect(restoreDatabase(DAMAGED_DUMP, { askToContinue: decline })).resolves.toBe(false);

    expect(decline).toHaveBeenCalledWith({ lost: { other: 1 }, repaired: 0 });
    expect(createPreRestoreBackup).not.toHaveBeenCalled();
    expect(leaveCloud).not.toHaveBeenCalled();
    expect(mockUnsafeResetDatabase).not.toHaveBeenCalled();
    expect(mockBatch).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('local-user');
  });

  it('restores only the good rows when the person accepts', async () => {
    const accept = jest.fn(async () => true);

    await expect(restoreDatabase(DAMAGED_DUMP, { askToContinue: accept })).resolves.toBe(true);

    const batched = mockBatch.mock.calls[0]?.[0] as { _raw: { id?: string } }[];
    expect(batched.map((record) => record._raw.id).filter(Boolean)).toEqual(['good']);
    expect(await AsyncStorage.getItem('currentUserSyncId')).toBe('imported-user');
  });

  it('never asks about a healthy backup', async () => {
    const healthy = JSON.stringify({
      _exportPlatform: 'android',
      _exportVersion: 26,
      notes: [goodRow('notes')],
    });

    await expect(restoreDatabase(healthy, { askToContinue })).resolves.toBe(true);

    expect(askToContinue).not.toHaveBeenCalled();
  });
});

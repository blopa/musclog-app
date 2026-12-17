import AsyncStorage from '@react-native-async-storage/async-storage';
import { Q } from '@nozbe/watermelondb';

import { MACRO_STREAK_STATE } from '@/constants/misc';
import { database } from '@/database';
import { decryptOptionalString } from '@/database/encryptionHelpers';
import type NutritionLog from '@/database/models/NutritionLog';
import { fetchByIds } from '@/database/queryByIds';
import { SavedForLaterService } from '@/database/services/SavedForLaterService';
import {
  exportLogsToHealthPlatform,
  removeLogsFromHealthPlatform,
} from '@/services/nutritionHealthExport';
import { utcDayKeyFromLocalDate, utcNormalizedDayKey } from '@/utils/calendarDate';
import { widgetEvents } from '@/utils/widgetEvents';

jest.mock('@nozbe/watermelondb', () => ({
  Q: {
    where: jest.fn((field: string, condition: unknown) => ({ field, condition })),
    eq: jest.fn((value: unknown) => ({ kind: 'eq', value })),
    sortBy: jest.fn((field: string, direction: string) => ({ kind: 'sortBy', field, direction })),
    asc: 'asc',
    desc: 'desc',
  },
}));

jest.mock('@/database', () => ({
  database: {
    get: jest.fn(),
    write: jest.fn(async (callback: (writer?: unknown) => unknown) => callback({})),
    batch: jest.fn(async () => undefined),
  },
}));

jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));

jest.mock('@/services/nutritionHealthExport', () => ({
  exportLogsToHealthPlatform: jest.fn(async () => undefined),
  removeLogsFromHealthPlatform: jest.fn(async () => undefined),
}));

jest.mock('@/utils/widgetEvents', () => ({
  widgetEvents: { emitNutritionWidgetUpdate: jest.fn() },
}));

jest.mock('@/constants/database', () => ({
  REPAIR_DESCRIPTORS: { savedForLater: 'savedForLater' },
}));

jest.mock('@/database/services/DatabaseRepairService', () => ({
  DatabaseRepairService: {},
  withRepair: jest.fn((_descriptors: unknown, run: () => unknown) => run()),
}));

const { withRepair } = require('@/database/services/DatabaseRepairService');

const mockDatabase = database as jest.Mocked<typeof database>;

const IS_NULL = { kind: 'eq', value: null };

type CollectionStub = {
  created: any[];
  find: jest.Mock;
  prepareCreate: jest.Mock;
  query: jest.Mock;
  queryClauses: unknown[][];
};

function makeCollection(table: string, options: { find?: unknown; rows?: unknown[] } = {}) {
  const created: any[] = [];
  const queryClauses: unknown[][] = [];

  const collection: CollectionStub = {
    created,
    queryClauses,
    find: jest.fn().mockResolvedValue(options.find),
    prepareCreate: jest.fn((callback: (r: any) => void) => {
      const record: any = { id: `${table}-${created.length + 1}` };
      callback(record);
      created.push(record);
      return record;
    }),
    query: jest.fn((...clauses: unknown[]) => {
      queryClauses.push(clauses);
      return { fetch: jest.fn().mockResolvedValue(options.rows ?? []) };
    }),
  };

  return collection;
}

function wireDatabase(map: Record<string, CollectionStub>) {
  mockDatabase.get.mockImplementation(
    ((table: string) => (map[table] ??= makeCollection(table))) as any
  );
  return map;
}

function stubLog(overrides: Record<string, unknown> = {}) {
  const record: any = {
    id: 'log-1',
    foodId: 'food-1',
    amount: 100,
    portionId: 'portion-1',
    loggedFoodNameRaw: 'cipher-name',
    loggedCaloriesRaw: 'cipher-cal',
    loggedProteinRaw: 'cipher-pro',
    loggedCarbsRaw: 'cipher-carb',
    loggedFatRaw: 'cipher-fat',
    loggedFiberRaw: 'cipher-fib',
    loggedMicrosRaw: 'cipher-mic',
    loggedMealName: undefined,
    groupId: undefined,
    deletedAt: undefined,
    ...overrides,
  };
  record.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
    mutator(record);
    return record;
  });
  return record as NutritionLog & Record<string, any>;
}

function stubItem(overrides: Record<string, unknown> = {}) {
  const record: any = {
    id: 'item-1',
    groupId: 'group-1',
    foodId: 'food-1',
    amount: 100,
    portionId: 'portion-1',
    loggedFoodNameRaw: 'cipher-name',
    loggedCaloriesRaw: 'cipher-cal',
    loggedProteinRaw: 'cipher-pro',
    loggedCarbsRaw: 'cipher-carb',
    loggedFatRaw: 'cipher-fat',
    loggedFiberRaw: 'cipher-fib',
    loggedMicrosRaw: 'cipher-mic',
    loggedMealName: undefined,
    originalGroupId: undefined,
    deletedAt: undefined,
    ...overrides,
  };
  record.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
    mutator(record);
    return record;
  });
  return record;
}

function stubGroup(overrides: Record<string, unknown> = {}) {
  const record: any = { id: 'group-1', name: 'Leftovers', deletedAt: undefined, ...overrides };
  record.prepareUpdate = jest.fn((mutator: (r: any) => void) => {
    mutator(record);
    return record;
  });
  return record;
}

describe('SavedForLaterService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('saveGroupForLater — note encryption', () => {
    it('stores the note as ciphertext that round-trips back to the original text', async () => {
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater(
        [stubLog()],
        'Leftovers',
        'dinner',
        Date.now(),
        100,
        'Half the curry, reheat 2 min'
      );

      const [group] = map.saved_for_later_groups.created;
      expect(group.noteRaw).toBeDefined();
      expect(group.noteRaw).not.toBe('Half the curry, reheat 2 min');
      expect(group.noteRaw).not.toContain('curry');
      await expect(decryptOptionalString(group.noteRaw)).resolves.toBe(
        'Half the curry, reheat 2 min'
      );
    });

    it('leaves the note column unset rather than storing empty ciphertext', async () => {
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater([stubLog()], 'Leftovers', 'dinner', Date.now());

      expect(map.saved_for_later_groups.created[0].noteRaw).toBeUndefined();
    });

    it('encrypts before opening the write block, so no async crypto runs in the transaction', async () => {
      wireDatabase({});
      let writeOpened = false;
      (mockDatabase.write as jest.Mock).mockImplementationOnce(async (callback: () => unknown) => {
        writeOpened = true;
        return await callback();
      });

      const promise = SavedForLaterService.saveGroupForLater(
        [stubLog()],
        'Leftovers',
        'dinner',
        Date.now(),
        100,
        'secret'
      );
      expect(writeOpened).toBe(false);

      await promise;
      expect(writeOpened).toBe(true);
    });
  });

  describe('Health platform mirroring', () => {
    it('removes a fully saved log from the health platform', async () => {
      const log = stubLog({ id: 'log-full', externalId: 'hc-1' });
      wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'All', 'lunch', Date.now(), 100);

      expect(removeLogsFromHealthPlatform).toHaveBeenCalledWith(
        [log],
        'SavedForLaterService.saveGroupForLater'
      );
      expect(exportLogsToHealthPlatform).not.toHaveBeenCalled();
    });

    it('re-exports a partially saved log at its reduced amount', async () => {
      const log = stubLog({ id: 'log-part', amount: 200, externalId: 'hc-2' });
      wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'Half', 'lunch', Date.now(), 40);

      expect(exportLogsToHealthPlatform).toHaveBeenCalledWith(
        [log],
        'SavedForLaterService.saveGroupForLater'
      );
      expect((log as any).amount).toBeCloseTo(120);
      expect(removeLogsFromHealthPlatform).not.toHaveBeenCalled();
    });

    it('exports the logs created when a saved group is tracked', async () => {
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: stubGroup() }),
        saved_for_later_items: makeCollection('i', {
          rows: [stubItem({ id: 'i1' }), stubItem({ id: 'i2' })],
        }),
      });

      await SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'dinner');

      expect(exportLogsToHealthPlatform).toHaveBeenCalledWith(
        map.nutrition_logs.created,
        'SavedForLaterService.trackGroup'
      );
      expect(map.nutrition_logs.created).toHaveLength(2);
    });

    it('exports nothing when the group was already tracked by a concurrent call', async () => {
      wireDatabase({
        saved_for_later_groups: makeCollection('g', {
          find: stubGroup({ deletedAt: Date.now() }),
        }),
        saved_for_later_items: makeCollection('i', { rows: [stubItem()] }),
      });

      await SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'dinner');

      expect(exportLogsToHealthPlatform).not.toHaveBeenCalled();
    });

    it('does not mirror anything when the write fails', async () => {
      wireDatabase({});
      (mockDatabase.write as jest.Mock).mockRejectedValueOnce(new Error('disk full'));

      await expect(
        SavedForLaterService.saveGroupForLater([stubLog()], 'x', 'lunch', Date.now())
      ).rejects.toThrow('disk full');
      expect(removeLogsFromHealthPlatform).not.toHaveBeenCalled();
      expect(exportLogsToHealthPlatform).not.toHaveBeenCalled();
    });
  });

  describe('saveGroupForLater — percentages', () => {
    it('snapshots the whole log and soft-deletes the original at 100%', async () => {
      const log = stubLog({ amount: 250 });
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'Leftovers', 'lunch', Date.now(), 100);

      expect(map.saved_for_later_items.created[0].amount).toBe(250);
      expect(typeof (log as any).deletedAt).toBe('number');
      expect((log as any).amount).toBe(250);
    });

    it('splits the log at a partial percentage instead of deleting it', async () => {
      const log = stubLog({ amount: 200, enteredUnit: 'ml', enteredAmount: 250 });
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'Half', 'lunch', Date.now(), 40);

      expect(map.saved_for_later_items.created[0].amount).toBeCloseTo(80);
      expect((log as any).amount).toBeCloseTo(120);
      expect((log as any).enteredUnit).toBe('ml');
      expect((log as any).enteredAmount).toBeCloseTo(150);
      expect((log as any).deletedAt).toBeUndefined();
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
    });

    it('clears enteredUnit and enteredAmount on partial split when not cleanly scalable', async () => {
      const log = stubLog({ amount: 200, enteredUnit: 'ml', enteredAmount: 0 });
      wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'Half', 'lunch', Date.now(), 40);

      expect((log as any).enteredUnit).toBeUndefined();
      expect((log as any).enteredAmount).toBeUndefined();
    });

    it('clamps a percentage above 100 so the original is never scaled up', async () => {
      const log = stubLog({ amount: 100 });
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'All', 'lunch', Date.now(), 150);

      expect(map.saved_for_later_items.created[0].amount).toBe(100);
      expect(typeof (log as any).deletedAt).toBe('number');
    });

    it('copies the encrypted macro snapshot verbatim rather than re-encrypting it', async () => {
      const log = stubLog();
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater([log], 'Leftovers', 'lunch', Date.now());

      expect(map.saved_for_later_items.created[0]).toMatchObject({
        loggedFoodNameRaw: 'cipher-name',
        loggedCaloriesRaw: 'cipher-cal',
        loggedProteinRaw: 'cipher-pro',
        loggedCarbsRaw: 'cipher-carb',
        loggedFatRaw: 'cipher-fat',
        loggedFiberRaw: 'cipher-fib',
        loggedMicrosRaw: 'cipher-mic',
      });
    });

    it('remembers the meal group_id so a grouped meal can be restored as one meal', async () => {
      const map = wireDatabase({});

      await SavedForLaterService.saveGroupForLater(
        [
          stubLog({ id: 'a', groupId: 'meal-7', loggedMealName: 'Chicken bowl' }),
          stubLog({ id: 'b', groupId: 'meal-7', loggedMealName: 'Chicken bowl' }),
        ],
        'Leftovers',
        'dinner',
        Date.now()
      );

      expect(map.saved_for_later_items.created.map((i) => i.originalGroupId)).toEqual([
        'meal-7',
        'meal-7',
      ]);
      expect(map.saved_for_later_items.created.map((i) => i.loggedMealName)).toEqual([
        'Chicken bowl',
        'Chicken bowl',
      ]);
    });

    it('writes the group, its items and the original logs in one atomic batch', async () => {
      const logs = [stubLog({ id: 'a' }), stubLog({ id: 'b' })];
      const map = wireDatabase({});

      const group = await SavedForLaterService.saveGroupForLater(
        logs,
        'Leftovers',
        'dinner',
        Date.now()
      );

      expect(mockDatabase.write).toHaveBeenCalledTimes(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      const batched = (mockDatabase.batch as jest.Mock).mock.calls[0];
      expect(batched).toHaveLength(1 + 2 + 2);
      expect(batched[0]).toBe(group);
      expect(map.saved_for_later_items.created.every((i) => i.groupId === group.id)).toBe(true);
      expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
    });

    it('rethrows when the repair pass cannot recover the write', async () => {
      wireDatabase({});
      const failure = new Error('database disk image is malformed');
      (mockDatabase.write as jest.Mock).mockRejectedValueOnce(failure);

      await expect(
        SavedForLaterService.saveGroupForLater([stubLog()], 'Leftovers', 'dinner', Date.now())
      ).rejects.toThrow(failure);
      expect(withRepair).toHaveBeenCalledWith('savedForLater', expect.any(Function));
    });

    it('can run the whole save again after a repair pass', async () => {
      wireDatabase({});
      (mockDatabase.write as jest.Mock).mockRejectedValueOnce(new Error('corrupt'));
      (withRepair as jest.Mock).mockImplementationOnce(
        async (_descriptors: unknown, run: () => Promise<unknown>) => run().catch(() => run())
      );

      await expect(
        SavedForLaterService.saveGroupForLater([stubLog()], 'Leftovers', 'dinner', Date.now())
      ).resolves.toBeDefined();
      expect(mockDatabase.write).toHaveBeenCalledTimes(2);
    });
  });

  describe('reads', () => {
    it('lists only live groups, newest first', async () => {
      const map = wireDatabase({ saved_for_later_groups: makeCollection('g', { rows: [] }) });

      await SavedForLaterService.getAllGroups();

      expect(Q.where).toHaveBeenCalledWith('deleted_at', IS_NULL);
      expect(Q.sortBy).toHaveBeenCalledWith('created_at', 'desc');
      expect(map.saved_for_later_groups.queryClauses[0]).toHaveLength(2);
    });

    it('scopes a group read to its own live items', async () => {
      const group = stubGroup();
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: group }),
        saved_for_later_items: makeCollection('i', { rows: [stubItem()] }),
      });

      const result = await SavedForLaterService.getGroupWithItems('group-1');

      expect(result.group).toBe(group);
      expect(result.items).toHaveLength(1);
      expect(map.saved_for_later_items.queryClauses[0]).toEqual([
        { field: 'group_id', condition: 'group-1' },
        { field: 'deleted_at', condition: IS_NULL },
      ]);
    });

    it('loads every group with its live items in one items query', async () => {
      const groupA = stubGroup({ id: 'g-a' });
      const groupB = stubGroup({ id: 'g-b' });
      wireDatabase({ saved_for_later_groups: makeCollection('g', { rows: [groupA, groupB] }) });
      (fetchByIds as jest.Mock).mockResolvedValue([
        stubItem({ id: 'i1', groupId: 'g-a' }),
        stubItem({ id: 'i2', groupId: 'g-a' }),
      ]);

      const result = await SavedForLaterService.getAllGroupsWithItems();

      expect(fetchByIds).toHaveBeenCalledTimes(1);
      expect(fetchByIds).toHaveBeenCalledWith('saved_for_later_items', 'group_id', ['g-a', 'g-b'], {
        field: 'deleted_at',
        condition: IS_NULL,
      });
      expect(result.map(({ group, items }) => [group.id, items.map((item) => item.id)])).toEqual([
        ['g-a', ['i1', 'i2']],
        ['g-b', []],
      ]);
    });

    it('reports whether any saved meal exists', async () => {
      wireDatabase({ saved_for_later_groups: makeCollection('g', { rows: [] }) });
      await expect(SavedForLaterService.hasAnyGroups()).resolves.toBe(false);

      wireDatabase({ saved_for_later_groups: makeCollection('g', { rows: [stubGroup()] }) });
      await expect(SavedForLaterService.hasAnyGroups()).resolves.toBe(true);
    });
  });

  describe('trackGroup', () => {
    it('restores each item onto the target day and meal type, then consumes the group', async () => {
      const group = stubGroup();
      const items = [stubItem({ id: 'i1', amount: 80 }), stubItem({ id: 'i2', amount: 20 })];
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: group }),
        saved_for_later_items: makeCollection('i', { rows: items }),
      });
      const targetDate = new Date(2026, 7, 1);

      await SavedForLaterService.trackGroup('group-1', targetDate, 'breakfast');

      const logs = map.nutrition_logs.created;
      expect(logs).toHaveLength(2);
      expect(logs.map((l) => l.type)).toEqual(['breakfast', 'breakfast']);
      expect(logs.map((l) => l.amount)).toEqual([80, 20]);
      expect(utcNormalizedDayKey(logs[0].date, logs[0].timezone)).toBe(
        utcDayKeyFromLocalDate(targetDate)
      );

      expect(typeof group.deletedAt).toBe('number');
      expect(items.map((i) => typeof i.deletedAt)).toEqual(['number', 'number']);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(2 + 1 + 2);
      expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
    });

    it('restores the original meal group_id so a saved meal comes back grouped', async () => {
      const items = [
        stubItem({ id: 'i1', originalGroupId: 'meal-7', loggedMealName: 'Chicken bowl' }),
        stubItem({ id: 'i2', originalGroupId: undefined }),
      ];
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: stubGroup() }),
        saved_for_later_items: makeCollection('i', { rows: items }),
      });

      await SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'dinner');

      expect(map.nutrition_logs.created.map((l) => l.groupId)).toEqual(['meal-7', undefined]);
      expect(map.nutrition_logs.created[0].loggedMealName).toBe('Chicken bowl');
    });

    it('carries the encrypted snapshot straight back into the nutrition log', async () => {
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: stubGroup() }),
        saved_for_later_items: makeCollection('i', { rows: [stubItem()] }),
      });

      await SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'lunch');

      expect(map.nutrition_logs.created[0]).toMatchObject({
        loggedFoodNameRaw: 'cipher-name',
        loggedCaloriesRaw: 'cipher-cal',
        loggedMicrosRaw: 'cipher-mic',
      });
    });

    it('infers snapshotBasis from the linked Food and portion gramWeight and invalidates macro streak', async () => {
      const items = [
        stubItem({ id: 'i1', foodId: 'food-serving', portionId: 'portion-serving', amount: 2 }),
        stubItem({ id: 'i2', foodId: 'food-missing', portionId: 'portion-named', amount: 1 }),
        stubItem({ id: 'i3', foodId: 'food-mass', portionId: 'portion-mass', amount: 3 }),
      ];
      (fetchByIds as jest.Mock)
        .mockResolvedValueOnce([
          { id: 'food-serving', nutritionBasis: 'per_serving' },
          { id: 'food-mass', nutritionBasis: 'per_100g' },
        ])
        .mockResolvedValueOnce([
          { id: 'portion-serving', gramWeight: undefined },
          { id: 'portion-named', gramWeight: null },
          { id: 'portion-mass', gramWeight: 50 },
        ]);

      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: stubGroup() }),
        saved_for_later_items: makeCollection('i', { rows: items }),
      });

      await SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'lunch');

      expect(map.nutrition_logs.created.map((l) => l.snapshotBasis)).toEqual([
        'per_serving',
        'per_serving',
        'per_100g',
      ]);
      expect(AsyncStorage.removeItem).toHaveBeenCalledWith(MACRO_STREAK_STATE);
    });

    it('reads inside database.write and skips logging when the group is already deleted on concurrent calls', async () => {
      const group = stubGroup();
      const item = stubItem({ id: 'i1', foodId: 'food-1', amount: 80 });
      const items = [item];

      let writeTail = Promise.resolve();
      (mockDatabase.write as jest.Mock).mockImplementation((callback: () => unknown) => {
        const run = writeTail.then(() => callback());
        writeTail = run.then(
          () => undefined,
          () => undefined
        );
        return run;
      });

      const groupsCollection = makeCollection('saved_for_later_groups', { find: group });
      const itemsCollection: CollectionStub = {
        ...makeCollection('saved_for_later_items'),
        query: jest.fn((...clauses: unknown[]) => {
          itemsCollection.queryClauses.push(clauses);
          return {
            fetch: jest.fn(async () => {
              await Promise.resolve();
              return items.filter((entry) => entry.deletedAt == null);
            }),
          };
        }),
      };
      const logsCollection = makeCollection('nutrition_logs');
      wireDatabase({
        saved_for_later_groups: groupsCollection,
        saved_for_later_items: itemsCollection,
        nutrition_logs: logsCollection,
      });

      (fetchByIds as jest.Mock).mockResolvedValue([]);

      const first = SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'lunch');
      const second = SavedForLaterService.trackGroup('group-1', new Date(2026, 7, 1), 'lunch');

      // Reads must not have run before entering the serialized write block.
      expect(groupsCollection.find).not.toHaveBeenCalled();
      expect(itemsCollection.query).not.toHaveBeenCalled();
      expect(fetchByIds).not.toHaveBeenCalled();

      await Promise.all([first, second]);

      expect(logsCollection.created).toHaveLength(1);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect(widgetEvents.emitNutritionWidgetUpdate).toHaveBeenCalledTimes(1);
      expect(AsyncStorage.removeItem).toHaveBeenCalledTimes(1);
    });
  });

  describe('deleteGroup', () => {
    it('soft-deletes the group and its items without recreating any nutrition log', async () => {
      const group = stubGroup();
      const items = [stubItem({ id: 'i1' }), stubItem({ id: 'i2' })];
      const map = wireDatabase({
        saved_for_later_groups: makeCollection('g', { find: group }),
        saved_for_later_items: makeCollection('i', { rows: items }),
      });

      await SavedForLaterService.deleteGroup('group-1');

      expect(typeof group.deletedAt).toBe('number');
      expect(items.map((i) => typeof i.deletedAt)).toEqual(['number', 'number']);
      expect(map.nutrition_logs?.created ?? []).toHaveLength(0);
      expect(mockDatabase.batch).toHaveBeenCalledTimes(1);
      expect((mockDatabase.batch as jest.Mock).mock.calls[0]).toHaveLength(3);
      expect(widgetEvents.emitNutritionWidgetUpdate).not.toHaveBeenCalled();
    });
  });
});

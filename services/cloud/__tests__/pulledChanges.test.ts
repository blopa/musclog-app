import { fetchByIds, fetchRawByIds } from '@/database/queryByIds';
import { ExerciseService } from '@/database/services/ExerciseService';
import { NutritionService, publishNutritionChanges } from '@/database/services/NutritionService';
import { UserMetricService } from '@/database/services/UserMetricService';
import { showSnackbar } from '@/utils/snackbarService';

import type { AppliedRow } from '../inbox';
import { publishPulledRows } from '../pulledChanges';

jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn(), fetchRawByIds: jest.fn() }));
jest.mock('@/database/services/ExerciseService', () => ({
  ExerciseService: { refreshSearchText: jest.fn() },
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { deleteNutritionLogsBatch: jest.fn(async () => {}) },
  publishNutritionChanges: jest.fn(),
}));
jest.mock('@/database/services/UserMetricService', () => ({
  UserMetricService: { mirrorToHealthPlatform: jest.fn() },
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string, options?: object) => `${key}${JSON.stringify(options ?? {})}` },
}));
jest.mock('@/utils/snackbarService', () => ({ showSnackbar: jest.fn() }));

const row = (
  table: AppliedRow['table'],
  id: string,
  change: AppliedRow['change'] = 'created',
  isFromAssistant = false
): AppliedRow => ({ table, id, change, isFromAssistant });

type Log = { id: string; externalId?: string; deletedAt?: number };

let logs: Log[] = [];
let aliases: { id: string; exercise_id: string }[] = [];

const metric = (id: string) => ({
  id,
  type: 'weight',
  timezone: undefined,
  getDecrypted: async () => ({ value: 80 }),
});

const published = () => jest.mocked(publishNutritionChanges).mock.calls[0][1];
const idsOf = (list: readonly { id: string }[] | undefined) => list?.map(({ id }) => id);
const publish = (rows: AppliedRow[], options: { isJoining?: boolean; writesHealth?: boolean }) =>
  publishPulledRows(rows, { isJoining: false, writesHealth: false, ...options });

beforeEach(() => {
  jest.clearAllMocks();
  logs = [];
  aliases = [];
  jest
    .mocked(fetchByIds)
    .mockImplementation(async (table: string, _column: string, ids: readonly string[]) =>
      table === 'nutrition_logs'
        ? (logs.filter(({ id }) => ids.includes(id)) as never)
        : (ids.map(metric) as never)
    );
  jest
    .mocked(fetchRawByIds)
    .mockImplementation(
      async (_table: string, _column: string, ids: readonly string[]) =>
        aliases.filter(({ id }) => ids.includes(id)) as never
    );
});

describe('pulled food entries', () => {
  it('never writes another phone’s entries to the health platform', async () => {
    logs = [{ id: 'new' }, { id: 'linked', externalId: 'hk-1' }];

    await publish([row('nutrition_logs', 'new'), row('nutrition_logs', 'linked', 'updated')], {
      writesHealth: true,
    });

    expect(idsOf(published().updated)).toEqual(['linked']);
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it('removes only deletions that had reached the health platform', async () => {
    logs = [
      { id: 'linked', externalId: 'hk-1', deletedAt: 1 },
      { id: 'local', deletedAt: 1 },
    ];

    await publish(
      [row('nutrition_logs', 'linked', 'deleted'), row('nutrition_logs', 'local', 'deleted')],
      { writesHealth: true }
    );

    expect(idsOf(published().deleted)).toEqual(['linked']);
    expect(idsOf(published().updated)).toEqual([]);
  });

  it.each([
    [true, ['ai']],
    [false, []],
  ])('exports new assistant entries when writesHealth=%s', async (writesHealth, expected) => {
    logs = [{ id: 'ai' }];

    await publish([row('nutrition_logs', 'ai', 'created', true)], { writesHealth });

    expect(idsOf(published().updated)).toEqual(expected);
  });

  it('announces new assistant entries with an Undo that deletes them', async () => {
    logs = [{ id: 'ai' }, { id: 'edited' }, { id: 'phone' }];

    await publish(
      [
        row('nutrition_logs', 'ai', 'created', true),
        row('nutrition_logs', 'edited', 'updated', true),
        row('nutrition_logs', 'phone'),
      ],
      {}
    );

    expect(showSnackbar).toHaveBeenCalledWith(
      'success',
      'cloud.assistants.added{"count":1}',
      expect.objectContaining({ action: 'snackbar.undo{}' })
    );
    jest.mocked(showSnackbar).mock.calls[0][2]?.onAction?.();
    expect(NutritionService.deleteNutritionLogsBatch).toHaveBeenCalledWith([{ id: 'ai' }]);
  });

  it('stays quiet while joining', async () => {
    logs = [{ id: 'ai' }];

    await publish([row('nutrition_logs', 'ai', 'created', true)], {
      isJoining: true,
      writesHealth: true,
    });

    expect(showSnackbar).not.toHaveBeenCalled();
    expect(idsOf(published().updated)).toEqual([]);
  });
});

describe('pulled weigh-ins', () => {
  const rows = [
    row('user_metrics', 'ai', 'created', true),
    row('user_metrics', 'phone'),
    row('user_metrics', 'edited', 'updated', true),
  ];

  it('mirrors only new assistant weigh-ins', async () => {
    await publish(rows, { writesHealth: true });

    const [metrics, plains] = jest.mocked(UserMetricService.mirrorToHealthPlatform).mock.calls[0];
    expect(idsOf(metrics)).toEqual(['ai']);
    expect(plains).toEqual([{ value: 80, type: 'weight', timezone: '' }]);
  });

  it.each([[{ writesHealth: false }], [{ writesHealth: true, isJoining: true }]])(
    'mirrors nothing with %o',
    async (options) => {
      await publish(rows, options);

      expect(UserMetricService.mirrorToHealthPlatform).not.toHaveBeenCalled();
    }
  );
});

describe('pulled exercises', () => {
  it('refreshes the search text of exactly the pulled exercises and alias owners', async () => {
    aliases = [
      { id: 'alias-1', exercise_id: 'ex-2' },
      { id: 'alias-2', exercise_id: 'ex-1' },
    ];

    await publish(
      [
        row('exercises', 'ex-1'),
        row('exercise_aliases', 'alias-1'),
        row('exercise_aliases', 'alias-2', 'deleted'),
        row('foods', 'food-1'),
      ],
      {}
    );

    expect(ExerciseService.refreshSearchText).toHaveBeenCalledWith(['ex-1', 'ex-2']);
  });

  it('refreshes nothing when no exercise arrived', async () => {
    await publish([row('foods', 'food-1')], {});

    expect(ExerciseService.refreshSearchText).not.toHaveBeenCalled();
    expect(publishNutritionChanges).not.toHaveBeenCalled();
  });
});

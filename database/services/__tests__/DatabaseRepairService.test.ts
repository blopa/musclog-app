import { type TableGroupDescriptor } from '@/constants/database';
import { DatabaseRepairService, withRepair } from '@/database/services/DatabaseRepairService';
import { handleError } from '@/utils/handleError';

jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/database/wmdbRaw', () => ({ rawQueryViaWatermelon: jest.fn() }));
jest.mock('@/utils/bleWorkoutDataStorage', () => ({ deleteBleDataPointsFiles: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));

const first = { rootTable: 'first', children: [] } as TableGroupDescriptor;
const second = { rootTable: 'second', children: [] } as TableGroupDescriptor;

const unchanged = {
  attempted: false,
  repaired: false,
  reindexed: false,
  deletedRootIds: [],
  issues: [],
};
const removedRow = { ...unchanged, attempted: true, repaired: true, deletedRootIds: ['row-1'] };

describe('withRepair', () => {
  const repairIfNeeded = jest.spyOn(DatabaseRepairService, 'repairIfNeeded');

  beforeEach(() => {
    jest.clearAllMocks();
    repairIfNeeded.mockResolvedValue(unchanged);
  });

  it('does not look for damage when the operation works', async () => {
    await expect(withRepair(first, async () => 'done')).resolves.toBe('done');

    expect(repairIfNeeded).not.toHaveBeenCalled();
  });

  it('throws the failure when no repair changed anything', async () => {
    const failure = new Error('unrelated');
    const run = jest.fn().mockRejectedValue(failure);

    await expect(withRepair(first, run)).rejects.toBe(failure);

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs again once any of the repairs changed something', async () => {
    repairIfNeeded.mockResolvedValueOnce(unchanged).mockResolvedValueOnce(removedRow);
    const run = jest.fn().mockRejectedValueOnce(new Error('corrupt')).mockResolvedValue(null);
    const onRepaired = jest.fn().mockResolvedValue(undefined);

    await expect(withRepair([first, second], run, { onRepaired })).resolves.toBeNull();

    expect(run).toHaveBeenCalledTimes(2);
    expect(onRepaired).toHaveBeenCalledWith(['row-1']);
  });

  it('reports a failed retry and throws the original failure', async () => {
    repairIfNeeded.mockResolvedValue(removedRow);
    const failure = new Error('corrupt');
    const retryFailure = new Error('still corrupt');
    const run = jest.fn().mockRejectedValueOnce(failure).mockRejectedValue(retryFailure);

    await expect(withRepair(first, run)).rejects.toBe(failure);

    expect(handleError).toHaveBeenCalledWith(retryFailure, 'DatabaseRepairService.withRepair');
  });
});

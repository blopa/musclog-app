import { type TableGroupDescriptor } from '@/constants/database';

type IntegrityIssue = {
  table: string;
  message: string;
  rowId?: number;
};

export interface DatabaseRepairResult {
  attempted: boolean;
  repaired: boolean;
  reindexed: boolean;
  deletedRootIds: string[];
  issues: IntegrityIssue[];
}

const NO_OP_RESULT: DatabaseRepairResult = {
  attempted: false,
  repaired: false,
  reindexed: false,
  deletedRootIds: [],
  issues: [],
};

export class DatabaseRepairService {
  static async repairIfNeeded(
    _error: unknown,
    _descriptor: TableGroupDescriptor
  ): Promise<DatabaseRepairResult> {
    return NO_OP_RESULT;
  }
}

export function withRepair<T>(
  _descriptors: TableGroupDescriptor | readonly TableGroupDescriptor[],
  run: () => Promise<T>,
  _options?: { onRepaired?: (deletedRootIds: string[]) => Promise<void> }
): Promise<T> {
  return run();
}

import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { RESTORE_ORDER, SETTINGS_EXCLUDED_TYPES } from '@/constants/exportImport';
import { getExportPlatform } from '@/constants/platform';
import { encrypt } from '@/utils/encryption';

import type { AsyncStorageDump } from './asyncStorageBackup';
import { decryptCycleText } from './cyclePayload';
import { hasEncryptedColumns, openRow, type TableRow } from './portableRows';

export type ExportDump = {
  _exportVersion: number;
  [tableName: string]: unknown;
};

// A function that runs raw SQL and returns rows. Inject the WatermelonDB-backed
// runner (rawQueryViaWatermelon) for any live path — never an expo-sqlite
// connection to musclog.db while the app is running (see docs/FIXES.md).
export type RawQueryRunner = (
  sql: string,
  args?: (string | number | boolean | null)[]
) => Promise<Record<string, unknown>[]>;

export type CapturedTableRows = Record<string, Record<string, unknown>[]>;

export type DumpDatabaseOptions = {
  includeDeletedRecords?: boolean;
  keepCycleCiphertext?: boolean;
  exportVersion?: number;
  asyncStorageData?: AsyncStorageDump;
};

type DumpRowsOptions = {
  exportVersion?: number;
  keepCycleCiphertext?: boolean;
  asyncStorageData?: AsyncStorageDump;
};

export const LIST_USER_TABLES_SQL =
  "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';";

export function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

export function selectAllRowsSql(tableName: string, includeDeletedRecords = true): string {
  const deletedRecordsClause = includeDeletedRecords ? '' : " WHERE _status != 'deleted'";
  return `SELECT * FROM ${quoteIdentifier(tableName)}${deletedRecordsClause};`;
}

export function excludeSoftDeletedRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.filter((row) => row.deleted_at == null || row.deleted_at === '');
}

const CYCLE_PAYLOAD_TABLES = new Set(['cycle_periods', 'cycle_day_logs', 'cycle_contexts']);

function addAsyncStorageDump(dbData: ExportDump, snapshot?: AsyncStorageDump): void {
  if (!snapshot || Object.keys(snapshot).length === 0) {
    return;
  }

  dbData._async_storage_ = snapshot;
}

const TABLES_WITH_UNREADABLE_ROWS = new Set(['scale_readings', 'meal_prep_records']);

async function openRowForExport(tableName: string, row: TableRow): Promise<TableRow> {
  try {
    return { ...(await openRow(tableName, row)), _decrypted: true };
  } catch (error) {
    if (TABLES_WITH_UNREADABLE_ROWS.has(tableName)) {
      return row;
    }

    throw error;
  }
}

export async function dumpRowsToJson(
  tableRows: CapturedTableRows,
  encryptionPhrase?: string,
  options: DumpRowsOptions = {}
): Promise<string> {
  const dbData: ExportDump = {
    _exportVersion: options.exportVersion ?? CURRENT_DATABASE_VERSION,
    _exportPlatform: getExportPlatform(),
  };

  for (const tableName of RESTORE_ORDER) {
    const rows = tableRows[tableName];
    if (!rows) {
      continue;
    }

    if (tableName === 'settings') {
      dbData.settings = rows.filter((row) => !SETTINGS_EXCLUDED_TYPES.includes(String(row.type)));
      continue;
    }

    if (CYCLE_PAYLOAD_TABLES.has(tableName) || tableName === 'menstrual_cycles') {
      const column = tableName === 'menstrual_cycles' ? 'config' : 'payload';
      const live = rows.filter((row) => row.deleted_at == null);
      if (options.keepCycleCiphertext) {
        dbData[tableName] = live;
        continue;
      }

      dbData[tableName] = await Promise.all(
        live.map(async (row) => {
          const text = await decryptCycleText(row[column] as string | undefined);

          return text == null ? row : { ...row, [column]: text, _decrypted: true };
        })
      );
      continue;
    }

    if (hasEncryptedColumns(tableName)) {
      // A pre-migration capture stays on this device, so its Meal Prep records keep the device key.
      dbData[tableName] =
        tableName === 'meal_prep_records' && options.keepCycleCiphertext
          ? rows
          : await Promise.all(rows.map((row) => openRowForExport(tableName, row)));
      continue;
    }

    dbData[tableName] = rows;
  }

  addAsyncStorageDump(dbData, options.asyncStorageData);

  let jsonString = JSON.stringify(dbData, null, 2);
  if (encryptionPhrase && encryptionPhrase.trim()) {
    jsonString = await encrypt(jsonString, encryptionPhrase.trim());
  }

  return jsonString;
}

export async function dumpDatabaseWithQueryRunner(
  queryRunner: RawQueryRunner,
  encryptionPhrase?: string,
  options: DumpDatabaseOptions = {}
): Promise<string> {
  const includeDeletedRecords = options.includeDeletedRecords ?? true;
  const tableRows = (await queryRunner(LIST_USER_TABLES_SQL)) as { name: string }[];
  const existingTables = new Set(tableRows.map((row) => row.name));
  const capturedRows: CapturedTableRows = {};

  for (const tableName of RESTORE_ORDER) {
    if (!existingTables.has(tableName)) {
      continue;
    }

    const rows = await queryRunner(selectAllRowsSql(tableName, includeDeletedRecords));
    capturedRows[tableName] = includeDeletedRecords ? rows : excludeSoftDeletedRows(rows);
  }

  return dumpRowsToJson(capturedRows, encryptionPhrase, {
    exportVersion: options.exportVersion,
    asyncStorageData: options.asyncStorageData,
    keepCycleCiphertext: options.keepCycleCiphertext,
  });
}

export async function decryptCyclePayloadsInDump(json: string): Promise<string> {
  const dump = JSON.parse(json) as Record<string, unknown>;
  for (const tableName of [...CYCLE_PAYLOAD_TABLES, 'menstrual_cycles']) {
    const rows = dump[tableName];
    if (!Array.isArray(rows)) {
      continue;
    }

    const column = tableName === 'menstrual_cycles' ? 'config' : 'payload';
    dump[tableName] = await Promise.all(
      rows.map(async (row: Record<string, unknown>) => {
        if (row._decrypted === true) {
          return row;
        }

        const text = await decryptCycleText(row[column] as string | undefined);
        return text == null ? row : { ...row, [column]: text, _decrypted: true };
      })
    );
  }

  return JSON.stringify(dump);
}

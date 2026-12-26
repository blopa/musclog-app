import { CURRENT_DATABASE_VERSION } from '@/constants/database';
import { RESTORE_ORDER, SETTINGS_EXCLUDED_TYPES } from '@/constants/exportImport';
import { getExportPlatform } from '@/constants/platform';
import { decryptDatabaseValue, encrypt } from '@/utils/encryption';

import type { AsyncStorageDump } from './asyncStorageBackup';
import { decryptCycleText } from './cyclePayload';
import {
  decryptNumber,
  decryptNutritionLogSnapshotRow,
  decryptOptionalString,
  nutritionLogSnapshotToExportFields,
  readSavedForLaterGroupNote,
} from './encryptionHelpers';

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

    if (tableName === 'user_metrics') {
      const decryptedRows = await Promise.all(
        rows.map(async (row) => {
          const [value, unit] = await Promise.all([
            decryptNumber(row.value as string | undefined),
            decryptOptionalString(row.unit as string | undefined),
          ]);

          return { ...row, value, unit, _decrypted: true };
        })
      );
      dbData.user_metrics = decryptedRows;
      continue;
    }

    if (tableName === 'scale_readings') {
      dbData.scale_readings = await Promise.all(
        rows.map(async (row) => {
          if (typeof row.payload !== 'string') {
            return row;
          }

          try {
            const text = await decryptDatabaseValue(row.payload);
            if (!text.trim()) {
              return row;
            }

            const payload: unknown = JSON.parse(text);
            if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
              return row;
            }

            return { ...row, payload: text, _decrypted: true };
          } catch {
            return row;
          }
        })
      );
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

    if (tableName === 'meal_prep_records') {
      // Portable exports use the user's backup encryption (if selected), not the
      // source device's database key. Pre-migration capture stays device-local.
      dbData[tableName] = options.keepCycleCiphertext
        ? rows
        : await Promise.all(
            rows.map(async (row) => {
              try {
                const text = await decryptDatabaseValue(row.payload as string | undefined);
                return text ? { ...row, payload: text, _decrypted: true } : row;
              } catch {
                return row;
              }
            })
          );
      continue;
    }

    if (tableName === 'nutrition_logs' || tableName === 'saved_for_later_items') {
      const decryptedRows = await Promise.all(
        rows.map(async (row) => ({
          ...row,
          ...nutritionLogSnapshotToExportFields(await decryptNutritionLogSnapshotRow(row)),
        }))
      );
      dbData[tableName] = decryptedRows;
      continue;
    }

    if (tableName === 'saved_for_later_groups') {
      const decryptedRows = await Promise.all(
        rows.map(async (row) => ({
          ...row,
          note: await readSavedForLaterGroupNote(row),
          _decrypted: true,
        }))
      );

      dbData.saved_for_later_groups = decryptedRows;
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

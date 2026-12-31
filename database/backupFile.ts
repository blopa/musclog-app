import { z } from 'zod';

import { EXPORT_PLATFORMS } from '@/constants/platform';
import { checkRows, type PlacedRow } from '@/utils/rows/checkRows';
import { TABLE_NAMES } from '@/utils/rows/columns';
import { type Damage, damageIn } from '@/utils/rows/damage';
import type { Row } from '@/utils/rows/rowSchema';

import { schema } from './schema';

const backupFileSchema = z.looseObject({
  _exportVersion: z.number().int().min(1).max(100),
  _exportPlatform: z.enum(EXPORT_PLATFORMS).optional(),
  _async_storage_: z.record(z.string(), z.string().nullable().optional()).optional(),
  ...Object.fromEntries(TABLE_NAMES.map((table) => [table, z.array(z.unknown()).optional()])),
});

type BackupFile = z.infer<typeof backupFileSchema>;

export type BackupContents = Pick<
  BackupFile,
  '_exportVersion' | '_exportPlatform' | '_async_storage_'
> & { tables: Record<string, Row[]> };

export type BackupReading =
  { backup: BackupContents; damage: Damage | null } | { problems: string[] };

const isTombstone = ({ row }: PlacedRow): boolean => (row as Row | null)?._status === 'deleted';

function withoutOlderCopies(rows: readonly Row[]): Row[] {
  const newest = new Map<unknown, Row>();

  for (const row of rows) {
    const current = newest.get(row.id);

    if (!current || Number(row.updated_at ?? 0) > Number(current.updated_at ?? 0)) {
      newest.set(row.id, row);
    }
  }

  return [...newest.values()];
}

export function readBackup(parsed: unknown): BackupReading {
  const { success, data, error } = backupFileSchema.safeParse(parsed);

  if (!success) {
    return {
      problems: error.issues.map(
        ({ path, message }) => `${path.map(String).join('.')}: ${message}`
      ),
    };
  }

  const placed = TABLE_NAMES.flatMap((table) =>
    ((data[table] ?? []) as unknown[]).map((row): PlacedRow => ({ table, row }))
  ).filter((entry) => !isTombstone(entry));
  const checked = checkRows(placed, { source: 'backup', mends: true });
  const tables: Record<string, Row[]> = {};

  checked.rows.forEach((row, index) => {
    if (row) {
      (tables[placed[index].table] ??= []).push(row);
    }
  });

  const { _exportVersion, _exportPlatform, _async_storage_ } = data;

  return {
    backup: {
      _exportVersion,
      _exportPlatform,
      _async_storage_,
      tables: Object.fromEntries(
        Object.entries(tables).map(([table, rows]) => [table, withoutOlderCopies(rows)])
      ),
    },
    damage: damageIn(placed, checked, { isOlderFormat: _exportVersion < schema.version }),
  };
}

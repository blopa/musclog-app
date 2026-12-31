import { isRecord } from '@/utils/isRecord';

import { type CheckedRows, isDeleted, type PlacedRow } from './checkRows';
import { linksOf } from './links';

const LOST_KIND_OF_TABLE = {
  workout_logs: 'workouts',
  workout_templates: 'templates',
  workout_plans: 'plans',
  meals: 'meals',
  nutrition_logs: 'diary',
  user_metrics: 'measurements',
} as const;

export const LOST_KINDS = [...Object.values(LOST_KIND_OF_TABLE), 'other'] as const;
export type LostKind = (typeof LOST_KINDS)[number];

export interface Damage {
  lost: Partial<Record<LostKind, number>>;
  repaired: number;
}

const kindOf = (table: string): LostKind =>
  LOST_KIND_OF_TABLE[table as keyof typeof LOST_KIND_OF_TABLE] ?? 'other';

export function damageIn(
  placed: readonly PlacedRow[],
  { rows, mended }: CheckedRows,
  { isOlderFormat }: { isOlderFormat: boolean }
): Damage | null {
  const lostRows = placed.filter((_, index) => rows[index] === null);
  const lostNames = new Set(
    lostRows.map(({ table, row }) => `${table}/${isRecord(row) ? String(row.id) : ''}`)
  );
  const isCountedWithItsWhole = ({ table, row }: PlacedRow): boolean =>
    isRecord(row) &&
    linksOf(table, row).some(
      ({ bond, to, id }) => bond === 'partOf' && lostNames.has(`${to}/${id}`)
    );

  const lost: Damage['lost'] = {};

  for (const { table, row } of lostRows) {
    if (!isDeleted(row) && !isCountedWithItsWhole({ table, row })) {
      const kind = kindOf(table);
      lost[kind] = (lost[kind] ?? 0) + 1;
    }
  }

  const repaired = new Set(
    mended
      .filter(({ index, wasAbsent }) => {
        const isUnnoticed = isDeleted(placed[index].row) || (wasAbsent && isOlderFormat);
        return rows[index] !== null && !isUnnoticed;
      })
      .map(({ index }) => index)
  ).size;

  return Object.keys(lost).length > 0 || repaired > 0 ? { lost, repaired } : null;
}

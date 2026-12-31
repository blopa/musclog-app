import { FOODS } from '../../../utils/cloud/documentKeys';
import type { DocumentRows, SyncRow } from '../../../utils/cloud/documentRows';
import {
  isSharedFoodId,
  shareableFood,
  type SharedFood,
  withoutSharedPart,
  withSharedPart,
} from '../../../utils/cloud/sharedFoods';

const FOODS_TABLE = 'foods';

const CONTRIBUTE = `INSERT INTO shared_foods (id, body)
  SELECT value ->> 'id', value ->> 'body' FROM json_each(?1) WHERE true
  ON CONFLICT (id) DO NOTHING`;
const LOAD = `SELECT id, body FROM shared_foods WHERE id IN (SELECT value FROM json_each(?1))`;

const sharedRows = (rows: DocumentRows): SyncRow[] =>
  (rows[FOODS_TABLE] ?? []).filter(({ id }) => isSharedFoodId(id));

export const holdsFoods = (kind: string): boolean => kind === FOODS;

export class FoodTable {
  constructor(
    private readonly shared: ReadonlyMap<string, SharedFood>,
    readonly contributed: number
  ) {}

  unfold(rows: DocumentRows): DocumentRows {
    return this.eachFood(rows, withSharedPart);
  }

  fold(rows: DocumentRows): DocumentRows {
    return this.eachFood(rows, withoutSharedPart);
  }

  private eachFood(
    rows: DocumentRows,
    convert: (row: SyncRow, shared: SharedFood | undefined) => SyncRow
  ): DocumentRows {
    const foods = rows[FOODS_TABLE];

    return foods
      ? { ...rows, [FOODS_TABLE]: foods.map((row) => convert(row, this.shared.get(row.id))) }
      : rows;
  }
}

export async function loadFoodTable(
  db: D1Database,
  stored: DocumentRows[],
  pushed: DocumentRows[] = []
): Promise<FoodTable> {
  const offered = pushed.flatMap(sharedRows);
  const ids = new Set([...stored.flatMap(sharedRows), ...offered].map(({ id }) => id));

  if (ids.size === 0) {
    return new FoodTable(new Map(), 0);
  }

  const canonical = offered.flatMap((row) => {
    const body = shareableFood(row);
    return body ? [{ id: row.id, body: JSON.stringify(body) }] : [];
  });
  const load = db.prepare(LOAD).bind(JSON.stringify([...ids]));
  const results =
    canonical.length > 0
      ? await db.batch<{ id: string; body: string }>([
          db.prepare(CONTRIBUTE).bind(JSON.stringify(canonical)),
          load,
        ])
      : [await load.all<{ id: string; body: string }>()];
  const found = results.at(-1)?.results ?? [];

  return new FoodTable(
    new Map(found.map(({ id, body }) => [id, JSON.parse(body) as SharedFood])),
    canonical.length > 0 ? (results[0]?.meta.changes ?? 0) : 0
  );
}

import type { SyncRow } from './documentRows';

export const SHARED_FOOD_PROVIDERS = ['openfood', 'usda', 'cnf', 'musclog', 'foundation'] as const;
export type SharedFoodProvider = (typeof SHARED_FOOD_PROVIDERS)[number];

export const SHARED_FOOD_COLUMNS = [
  'name',
  'brand',
  'barcode',
  'description',
  'calories',
  'protein',
  'carbs',
  'fat',
  'fiber',
  'external_id',
  'nutriscore',
  'ecoscore',
  'nova_group',
  'micros_json',
  'labels_json',
  'source',
  'image_url',
  'nutrition_basis',
  'grams_per_ml',
  'is_ai_generated',
] as const;

export type SharedFood = Partial<
  Record<(typeof SHARED_FOOD_COLUMNS)[number], string | number | boolean>
>;

const CLEARED = 'cleared';
const SHARED_ID = new RegExp(`^(?:${SHARED_FOOD_PROVIDERS.join('|')}):[A-Za-z0-9._-]{1,64}$`);

export function sharedFoodId(
  source: string | null | undefined,
  externalId: string | null | undefined
): string | null {
  if (!source || !externalId) {
    return null;
  }

  const id = externalId.startsWith(`${source}:`) ? externalId : `${source}:${externalId}`;
  return SHARED_ID.test(id) ? id : null;
}

export const isSharedFoodId = (id: string): boolean => SHARED_ID.test(id);

const TEXT_COLUMNS = {
  name: 200,
  brand: 200,
  barcode: 32,
  description: 1000,
  external_id: 80,
  nutriscore: 8,
  ecoscore: 8,
  micros_json: 4000,
  labels_json: 1000,
  source: 16,
  image_url: 500,
  nutrition_basis: 16,
} satisfies Partial<Record<(typeof SHARED_FOOD_COLUMNS)[number], number>>;

function canBeShared(column: (typeof SHARED_FOOD_COLUMNS)[number], value: unknown): boolean {
  if (column === 'is_ai_generated') {
    return value === false || value === 0;
  }

  if (column === 'image_url' && !String(value).startsWith('https://')) {
    return false;
  }

  return column in TEXT_COLUMNS
    ? typeof value === 'string' && value.length <= TEXT_COLUMNS[column as keyof typeof TEXT_COLUMNS]
    : typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

const isUntouched = (row: SyncRow): boolean =>
  row.gone === undefined && row.deleted_at == null && row.created_at === row.updated_at;

export function shareableFood(row: SyncRow): SharedFood | null {
  if (!isUntouched(row) || typeof row.name !== 'string') {
    return null;
  }

  const stated = SHARED_FOOD_COLUMNS.filter((column) => row[column] != null);

  return stated.every((column) => canBeShared(column, row[column]))
    ? (Object.fromEntries(stated.map((column) => [column, row[column]])) as SharedFood)
    : null;
}

export function withoutSharedPart(row: SyncRow, shared: SharedFood | undefined): SyncRow {
  if (row.gone || !shared) {
    return row;
  }

  const cleared = SHARED_FOOD_COLUMNS.filter(
    (column) => shared[column] !== undefined && row[column] == null
  );
  const own = Object.entries(row).filter(
    ([column, value]) => value !== shared[column as keyof SharedFood]
  );

  return { ...(Object.fromEntries(own) as SyncRow), [CLEARED]: cleared.join(',') };
}

export function withSharedPart(row: SyncRow, shared: SharedFood | undefined): SyncRow {
  const { [CLEARED]: cleared, ...own } = row;

  if (typeof cleared !== 'string') {
    return row;
  }

  const whole: SyncRow = { ...shared, ...(own as SyncRow) };

  for (const column of cleared.split(',')) {
    delete whole[column];
  }

  return whole;
}

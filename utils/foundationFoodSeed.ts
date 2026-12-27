export type FoundationFoodSeedRow = Record<string, string | undefined>;

export type FoundationCatalogue = 'common' | 'usda';

export interface FoundationFoodSeed {
  externalId: string;
  name: string;
  description: string;
  barcode?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  micros: Record<string, number>;
}

export const SEED_MICRO_COLUMNS: Readonly<Record<string, string>> = {
  magnesium: 'magnesium',
  sodium: 'sodium',
  sugar: 'sugar',
  vitamin_c: 'vitaminC',
  vitamin_d: 'vitaminD',
};

const MILLIGRAMS_PER_GRAM = 1000;
const VITAMIN_D_IU_PER_GRAM = 40_000_000;

const COLUMN_UNITS_PER_GRAM: Readonly<
  Record<FoundationCatalogue, Readonly<Record<string, number>>>
> = {
  common: {},
  usda: {
    magnesium: MILLIGRAMS_PER_GRAM,
    vitamin_c: MILLIGRAMS_PER_GRAM,
    vitamin_d: VITAMIN_D_IU_PER_GRAM,
  },
};

export function seedNumber(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? '0');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseFoundationFoodSeed(
  row: FoundationFoodSeedRow,
  catalogue: FoundationCatalogue
): FoundationFoodSeed {
  const micros: Record<string, number> = {};
  for (const [column, key] of Object.entries(SEED_MICRO_COLUMNS)) {
    const value = seedNumber(row[column]);
    if (value > 0) {
      micros[key] = value / (COLUMN_UNITS_PER_GRAM[catalogue][column] ?? 1);
    }
  }

  return {
    barcode: row.barcode || undefined,
    calories: seedNumber(row.kcal),
    carbs: seedNumber(row.carbs),
    description: row.description ?? '',
    externalId: String(row.external_id ?? ''),
    fat: seedNumber(row.fat),
    fiber: seedNumber(row.fiber),
    micros,
    name: row.name ?? '',
    protein: seedNumber(row.protein),
  };
}

import type { MicrosData } from '@/database/models/Food';
import { MILLIGRAMS_PER_GRAM, VITAMIN_D_IU_PER_GRAM } from '@/utils/nutrientUnits';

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
  micros: MicrosData;
}

const SEED_MICRO_COLUMNS: Readonly<Record<string, keyof MicrosData>> = {
  magnesium: 'magnesium',
  sodium: 'sodium',
  sugar: 'sugar',
  vitamin_c: 'vitaminC',
  vitamin_d: 'vitaminD',
};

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

function seedNumber(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? '0');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseFoundationFoodSeed(
  row: FoundationFoodSeedRow,
  catalogue: FoundationCatalogue
): FoundationFoodSeed {
  const micros: MicrosData = {};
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

// A generic bundled food keeps the id of the product its seed row was first built from, because the
// Game Boy's frozen food list is keyed by it: that id must not match the product itself.
export function hasCatalogueOnlyExternalId(food: {
  source?: string;
  barcode?: string | null;
}): boolean {
  return food.source === 'foundation' && !food.barcode;
}

export function repairUsdaSeedMicros(
  stored: MicrosData,
  row: FoundationFoodSeedRow
): MicrosData | undefined {
  const seed = parseFoundationFoodSeed(row, 'usda');
  const micros: MicrosData = { ...stored };
  let changed = false;

  for (const [column, key] of Object.entries(SEED_MICRO_COLUMNS)) {
    const value = micros[key];
    const next = seed.micros[key];

    if (value === 0 && next === undefined) {
      delete micros[key];
      changed = true;
    } else if (next !== undefined && value === seedNumber(row[column]) && value !== next) {
      micros[key] = next;
      changed = true;
    }
  }

  return changed ? micros : undefined;
}

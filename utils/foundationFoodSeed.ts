export type FoundationFoodSeedRow = Record<string, string | undefined>;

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

const SEED_MICRO_COLUMNS: Readonly<Record<string, string>> = {
  magnesium: 'magnesium',
  sodium: 'sodium',
  sugar: 'sugar',
  vitamin_c: 'vitaminC',
  vitamin_d: 'vitaminD',
};

function seedNumber(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? '0');
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseFoundationFoodSeed(row: FoundationFoodSeedRow): FoundationFoodSeed {
  const micros: Record<string, number> = {};
  for (const [column, key] of Object.entries(SEED_MICRO_COLUMNS)) {
    const value = seedNumber(row[column]);
    if (value > 0) {
      micros[key] = value;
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

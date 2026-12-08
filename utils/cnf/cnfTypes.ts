export type CnfLanguage = 'en' | 'fr';

export const CNF_NUTRIENT_FIELDS = [
  'calories',
  'protein',
  'fat',
  'carbs',
  'fiber',
  'sugar',
  'alcohol',
  'saturatedFat',
  'monounsaturatedFat',
  'polyFat',
  'transFat',
  'cholesterol',
  'sodium',
  'potassium',
  'calcium',
  'iron',
  'magnesium',
  'phosphorus',
  'zinc',
  'copper',
  'manganese',
  'selenium',
  'vitaminA',
  'vitaminD',
  'vitaminE',
  'vitaminK',
  'vitaminC',
  'thiamin',
  'riboflavin',
  'niacin',
  'pantothenicAcid',
  'vitaminB6',
  'biotin',
  'vitaminB12',
  'folicAcid',
  'folate',
  'caffeine',
] as const;

export type CnfNutrientField = (typeof CNF_NUTRIENT_FIELDS)[number];

export type CnfNutrition = Partial<Record<CnfNutrientField, number>>;

export type CnfMeasure = readonly [en: string, fr: string, grams: number];

export type CnfFood = {
  code: number;
  nameEn: string;
  nameFr: string;
  altEn: string;
  altFr: string;
  group: number;
  commentEn: string;
  commentFr: string;
  values: readonly (number | null)[];
  measures: readonly CnfMeasure[];
};

export type CnfSearchRow = {
  en: string;
  fr: string;
  altEn: string;
  altFr: string;
};

export type CnfCatalogue = {
  edition: string;
  source: string;
  fields: readonly (CnfNutrientField | null)[];
  groups: ReadonlyMap<number, { en: string; fr: string }>;
  foods: readonly CnfFood[];
  search: readonly CnfSearchRow[];
  byCode: ReadonlyMap<number, CnfFood>;
};

export type CnfMeasureOption = { name: string; gramWeight: number };

export type CnfProduct = {
  source: 'cnf';
  foodCode: number;
  name: string;
  groupName: string;
  comment: string;
  nutrition: CnfNutrition;
  measures: CnfMeasureOption[];
};

export const CNF_ID_PREFIX = 'cnf:';

export function cnfExternalId(code: number): string {
  return `${CNF_ID_PREFIX}${code}`;
}

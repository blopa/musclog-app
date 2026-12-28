import cnfNutrientTable from '@/data/cnfNutrients.json';
import type { MicrosData } from '@/database/models/Food';
import { DIVISOR_BY_UNIT } from '@/utils/nutrientUnits';

import { CNF_NUTRIENT_FIELDS, type CnfNutrientField, type CnfNutrition } from './cnfTypes';

const FIELD_NAMES: ReadonlySet<string> = new Set(CNF_NUTRIENT_FIELDS);

export const CNF_NUTRIENT_COLUMNS: readonly {
  code: number;
  field: CnfNutrientField;
  unit: string;
}[] = cnfNutrientTable.filter((entry): entry is typeof entry & { field: CnfNutrientField } =>
  FIELD_NAMES.has(entry.field)
);

const FIELD_BY_CODE: ReadonlyMap<number, CnfNutrientField> = new Map(
  CNF_NUTRIENT_COLUMNS.map(({ code, field }) => [code, field])
);

const UNIT_BY_FIELD: ReadonlyMap<CnfNutrientField, string> = new Map(
  CNF_NUTRIENT_COLUMNS.map(({ field, unit }) => [field, unit])
);

export const CNF_MACRO_FIELDS = ['calories', 'protein', 'fat', 'carbs', 'fiber'] as const;

const MACRO_FIELDS: ReadonlySet<CnfNutrientField> = new Set(CNF_MACRO_FIELDS);

export function cnfFieldForCode(code: number): CnfNutrientField | null {
  return FIELD_BY_CODE.get(code) ?? null;
}

export function toCanonicalAmount(published: number, field: CnfNutrientField): number | null {
  const divisor = DIVISOR_BY_UNIT[UNIT_BY_FIELD.get(field) ?? ''];
  if (!divisor || !Number.isFinite(published)) {
    return null;
  }

  return published / divisor;
}

export function cnfNutritionFromValues(
  values: readonly (number | null)[],
  fields: readonly (CnfNutrientField | null)[]
): CnfNutrition {
  const nutrition: CnfNutrition = {};
  fields.forEach((field, column) => {
    const published = values[column];
    if (field === null || published === null || published === undefined) {
      return;
    }

    const amount = toCanonicalAmount(published, field);
    if (amount !== null) {
      nutrition[field] = amount;
    }
  });

  return nutrition;
}

export function cnfMicrosFromNutrition(nutrition: CnfNutrition): MicrosData {
  const micros: MicrosData = {};
  for (const field of CNF_NUTRIENT_FIELDS) {
    const amount = nutrition[field];
    if (!MACRO_FIELDS.has(field) && amount !== undefined) {
      micros[field] = amount;
    }
  }

  if (nutrition.folate !== undefined && nutrition.folicAcid !== undefined) {
    micros.folate = nutrition.folate + nutrition.folicAcid;
  }

  return micros;
}

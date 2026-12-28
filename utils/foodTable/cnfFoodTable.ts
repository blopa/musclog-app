import type { MicrosData } from '@/database/models/Food';
import {
  cnfFieldForCode,
  cnfMicrosFromNutrition,
  cnfNutritionFromValues,
} from '@/utils/cnf/cnfNutrients';
import type { CnfNutrition } from '@/utils/cnf/cnfTypes';

import { buildFoodTableIndex, type FoodTableIndex, matchFoodTable } from './foodTableMatch';

type FoodTableFile = {
  nutrients: readonly number[];
  foods: Readonly<Record<string, readonly (number | null)[]>>;
};

type FoodNamesFile = { names: Readonly<Record<string, string>> };

export type FoodTableFood = {
  code: number;
  per100g: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  microsPer100g: MicrosData;
};

type OpenTable = { index: FoodTableIndex; foodFor: (code: number) => FoodTableFood };

function withTotalFolate({ folate, folicAcid, ...micros }: MicrosData): MicrosData {
  return folate === undefined && folicAcid === undefined
    ? micros
    : { ...micros, folate: (folate ?? 0) + (folicAcid ?? 0) };
}

function toFood(code: number, nutrition: CnfNutrition): FoodTableFood {
  const { calories = 0, protein = 0, carbs = 0, fat = 0, fiber = 0 } = nutrition;

  return {
    code,
    per100g: { kcal: calories, protein, carbs, fat, fiber },
    microsPer100g: withTotalFolate(cnfMicrosFromNutrition(nutrition)),
  };
}

function openFoodTable(): OpenTable {
  const table: FoodTableFile = require('@/data/cnfFoodTable.json');
  const { names }: FoodNamesFile = require('@/data/cnfFoodNamesEnUs.json');
  const fields = table.nutrients.map(cnfFieldForCode);

  return {
    index: buildFoodTableIndex(
      Object.entries(names).map(([code, name]) => ({ code: Number(code), names: [name] }))
    ),
    foodFor: (code) => toFood(code, cnfNutritionFromValues(table.foods[code], fields)),
  };
}

let opened: OpenTable | undefined;

export function findFoodInTable(name: string): FoodTableFood | null {
  opened ??= openFoodTable();
  const code = matchFoodTable(opened.index, name);

  return code === null ? null : opened.foodFor(code);
}

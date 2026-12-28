import type { MicrosData } from '@/database/models/Food';
import i18n from '@/lang/lang';
import {
  cnfFieldForCode,
  cnfMicrosFromNutrition,
  cnfNutritionFromValues,
} from '@/utils/cnf/cnfNutrients';
import type { CnfNutrition } from '@/utils/cnf/cnfTypes';
import { nutritionRules } from '@/utils/rules/nutrition';

import { cnfFoodNames } from './cnfFoodNames';
import {
  bestFoodTableMatch,
  buildFoodTableIndex,
  type FoodForm,
  foodFormOf,
  type FoodTableIndex,
  type FoodTableLanguage,
  pickFoodTableMatch,
} from './foodTableMatch';

type FoodTableFile = {
  nutrients: readonly number[];
  foods: Readonly<Record<string, readonly (number | null)[]>>;
};

export type FoodTableFood = {
  code: number;
  per100g: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  microsPer100g: MicrosData;
};

type OpenTable = {
  indexFor: (language: FoodTableLanguage) => FoodTableIndex | null;
  foodFor: (code: number) => FoodTableFood;
};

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
  const fields = table.nutrients.map(cnfFieldForCode);
  const indexes = new Map<FoodTableLanguage, FoodTableIndex | null>();
  let forms: ReadonlyMap<number, FoodForm> | undefined;

  const formsByCode = () => {
    forms ??= new Map(
      (cnfFoodNames('en') ?? []).map(({ code, names }) => [code, foodFormOf(names[0])])
    );

    return forms;
  };

  return {
    indexFor: (language) => {
      let index = indexes.get(language);
      if (index === undefined) {
        const foods = cnfFoodNames(language);
        index = foods
          ? buildFoodTableIndex(
              foods.map((food) => ({ ...food, form: formsByCode().get(food.code) })),
              language
            )
          : null;
        indexes.set(language, index);
      }

      return index;
    },
    foodFor: (code) => toFood(code, cnfNutritionFromValues(table.foods[code], fields)),
  };
}

function appLanguage(): FoodTableLanguage {
  const [language] = (i18n.resolvedLanguage ?? i18n.language ?? '').split('-');

  return language in nutritionRules.foodTable.words ? (language as FoodTableLanguage) : 'en';
}

let opened: OpenTable | undefined;

export function findFoodInTable(
  name: string,
  englishName?: string,
  language: FoodTableLanguage = appLanguage()
): FoodTableFood | null {
  opened ??= openFoodTable();
  const { indexFor, foodFor } = opened;
  const match = (of: FoodTableLanguage, query: string) => {
    const index = indexFor(of);

    return index ? bestFoodTableMatch(index, query) : null;
  };

  const code = pickFoodTableMatch([
    match('en', englishName?.trim() || name),
    language === 'en' ? null : match(language, name),
  ]);

  return code === null ? null : foodFor(code);
}

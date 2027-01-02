import {
  decryptNutritionLogSnapshotRow,
  nutritionLogSnapshotToExportFields,
} from '@/database/encryptionHelpers';
import type Food from '@/database/models/Food';
import type FoodFoodPortion from '@/database/models/FoodFoodPortion';
import type FoodPortion from '@/database/models/FoodPortion';
import type NutritionLog from '@/database/models/NutritionLog';
import { formatLocalCalendarDayIso } from '@/utils/calendarDate';
import { getDayStartMinutes } from '@/utils/foodClock';
import {
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  MusclogShareError,
  type NutritionDayShareEntry,
  type NutritionDayShareEnvelope,
  type ShareNutrients,
  type ShareRow,
} from '@/utils/share/shareEnvelope';
import { NUTRITION_DAY_SHARE_SPEC } from '@/utils/share/shareKinds';
import { type ShareBuild, shareSenderPayload } from '@/utils/share/shareSenderPayload';

import {
  applyCarriedFoodImage,
  defaultPortionLink,
  ingredientUnit,
  isActive,
  shareRow,
} from './shareRecords';

export interface BuildNutritionDayShareOptions {
  dayKey: string;
}

interface ResolvedEntry {
  food: Food;
  portion?: FoodPortion;
  nutrients: ShareNutrients;
  row: ShareRow;
  summary: NutritionDayShareEntry;
}

async function relatedFood(log: NutritionLog): Promise<Food | undefined> {
  try {
    const food = await log.food;
    return isActive(food) ? food : undefined;
  } catch {
    return undefined;
  }
}

async function carriablePortion(log: NutritionLog, food: Food): Promise<FoodPortion | undefined> {
  if (!log.portionId) {
    return undefined;
  }

  try {
    const portion = await log.portion;
    if (!isActive(portion) || !portion) {
      return undefined;
    }

    const owner = portion.ownerType;
    return !owner || (owner === 'food' && portion.ownerId === food.id) ? portion : undefined;
  } catch {
    return undefined;
  }
}

async function resolveEntry(log: NutritionLog): Promise<ResolvedEntry | undefined> {
  const food = await relatedFood(log);
  if (!food) {
    return undefined;
  }

  const portion = await carriablePortion(log, food);
  const nutrients = await log.getNutrients();
  const snapshot = nutritionLogSnapshotToExportFields(
    await decryptNutritionLogSnapshotRow(log._raw as Record<string, unknown>)
  );

  const row: ShareRow = {
    ...shareRow(log),
    logged_calories: snapshot.logged_calories,
    logged_carbs: snapshot.logged_carbs,
    logged_fat: snapshot.logged_fat,
    logged_fiber: snapshot.logged_fiber,
    logged_food_name: snapshot.logged_food_name,
    logged_micros_json: snapshot.logged_micros_json,
    logged_protein: snapshot.logged_protein,
  };
  if (!portion) {
    delete row.portion_id;
  }

  const unit = ingredientUnit(food, portion);
  return {
    food,
    nutrients,
    portion,
    row,
    summary: {
      amount: log.amount,
      calories: nutrients.calories,
      mealType: log.type,
      name: snapshot.logged_food_name || food.name,
      ...(unit === 'portion' && portion?.name ? { portionName: portion.name } : undefined),
      unit,
    },
  };
}

export async function buildNutritionDayShareEnvelope(
  logs: NutritionLog[],
  options: BuildNutritionDayShareOptions
): Promise<ShareBuild<NutritionDayShareEnvelope>> {
  const resolved = await Promise.all(logs.filter(isActive).map(resolveEntry));
  const entries = resolved.filter((entry): entry is ResolvedEntry => Boolean(entry));

  if (entries.length === 0) {
    throw new MusclogShareError('no-ingredients', 'Cannot share a day with nothing logged');
  }

  const foods = new Map<string, Food>();
  const portions = new Map<string, FoodPortion>();
  for (const { food, portion } of entries) {
    foods.set(food.id, food);
    if (portion) {
      portions.set(portion.id, portion);
    }
  }

  const defaultFoodLinks: FoodFoodPortion[] = [];
  for (const linked of await Promise.all([...foods.values()].map(defaultPortionLink))) {
    if (linked) {
      portions.set(linked.portion.id, linked.portion);
      defaultFoodLinks.push(linked.link);
    }
  }

  const totals = entries.reduce<ShareNutrients>(
    (sum, { nutrients }) => ({
      calories: sum.calories + nutrients.calories,
      carbs: sum.carbs + nutrients.carbs,
      fat: sum.fat + nutrients.fat,
      fiber: sum.fiber + nutrients.fiber,
      protein: sum.protein + nutrients.protein,
    }),
    { calories: 0, carbs: 0, fat: 0, fiber: 0, protein: 0 }
  );

  const dayStartMinutes = getDayStartMinutes();

  return {
    envelope: {
      _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
      createdAtMs: Date.now(),
      kind: 'nutritionDay',
      kindVersion: NUTRITION_DAY_SHARE_SPEC.kindVersion,
      records: {
        food_food_portions: defaultFoodLinks.map(shareRow),
        food_portions: [...portions.values()].map(shareRow),
        foods: [...foods.values()].map((food) => {
          const row = shareRow(food);
          applyCarriedFoodImage(row, false);
          return row;
        }),
        nutrition_logs: entries.map((entry) => entry.row),
      },
      summary: {
        dayKey: options.dayKey,
        ...(dayStartMinutes ? { dayStartMinutes } : undefined),
        entries: entries.map((entry) => entry.summary),
        totals,
      },
    },
    photo: 'none',
  };
}

export async function buildNutritionDaySharePayload(
  logs: NutritionLog[],
  options: BuildNutritionDayShareOptions
) {
  return shareSenderPayload(await buildNutritionDayShareEnvelope(logs, options));
}

export function nutritionDayShareKey(date: Date): string {
  return formatLocalCalendarDayIso(date);
}

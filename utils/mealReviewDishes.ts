import { digestibleCarbs } from '@/utils/carbsConvention';
import type { TrackMealIngredient, TrackMealItem } from '@/utils/coachAI';
import { singleFoodOf } from '@/utils/trackedMealTotals';

export type ReviewDish = {
  index: number | undefined;
  positions: number[];
  tag?: TrackMealItem;
};

export function groupDishes(rows: readonly Pick<TrackMealIngredient, 'item'>[]): ReviewDish[] {
  const dishes = new Map<number | undefined, ReviewDish>();
  rows.forEach((row, position) => {
    const index = row.item?.index;
    const dish = dishes.get(index);
    if (dish) {
      dish.positions.push(position);
    } else {
      dishes.set(index, { index, positions: [position], tag: row.item });
    }
  });

  return [...dishes.values()];
}

export function wholeDishAt(
  rows: readonly Pick<TrackMealIngredient, 'item'>[],
  positions: readonly number[]
): ReviewDish | undefined {
  return groupDishes(rows).find(
    (dish) =>
      dish.positions.length === positions.length &&
      dish.positions.every((position) => positions.includes(position))
  );
}

export function dishGrams(
  rows: readonly Pick<TrackMealIngredient, 'grams'>[],
  positions: readonly number[]
): number {
  return positions.reduce((total, position) => total + (rows[position]?.grams ?? 0), 0);
}

export function withMealGrams(rows: TrackMealIngredient[], grams: number): TrackMealIngredient[] {
  const everything = rows.map((_, index) => index);

  return Math.abs(dishGrams(rows, everything) - grams) > 1e-6
    ? withDishGrams(rows, everything, grams)
    : rows;
}

export function withDishGrams(
  rows: readonly TrackMealIngredient[],
  positions: readonly number[],
  grams: number
): TrackMealIngredient[] {
  const total = dishGrams(rows, positions);
  if (!(total > 0) || !(grams > 0)) {
    return [...rows];
  }

  const ratio = grams / total;

  return rows.map((row, position) =>
    positions.includes(position)
      ? {
          ...row,
          grams: row.grams * ratio,
          kcal: row.kcal * ratio,
          protein: row.protein * ratio,
          carbs: row.carbs * ratio,
          fat: row.fat * ratio,
          ...(row.fiber === undefined ? {} : { fiber: row.fiber * ratio }),
          ...(row.volume?.enteredAmount === undefined
            ? {}
            : { volume: { ...row.volume, enteredAmount: row.volume.enteredAmount * ratio } }),
          ...(row.item ? { item: { ...row.item, said: true } } : {}),
        }
      : row
  );
}

export function withRowsReplaced(
  rows: readonly TrackMealIngredient[],
  changedRows: ReadonlySet<number>,
  positions: readonly number[],
  replacement: TrackMealIngredient
): { ingredients: TrackMealIngredient[]; changedRows: number[] } {
  const [first] = positions;
  const ingredients: TrackMealIngredient[] = [];
  const changed: number[] = [];
  rows.forEach((row, position) => {
    if (position === first) {
      changed.push(ingredients.length);
      ingredients.push(replacement);
    } else if (!positions.includes(position)) {
      if (changedRows.has(position)) {
        changed.push(ingredients.length);
      }

      ingredients.push(row);
    }
  });

  return { ingredients, changedRows: changed };
}

export function withRowRemoved(
  rows: readonly TrackMealIngredient[],
  changedRows: ReadonlySet<number>,
  position: number
): { ingredients: TrackMealIngredient[]; changedRows: number[] } {
  const changed: number[] = [];
  rows.forEach((_, index) => {
    if (index !== position && changedRows.has(index)) {
      changed.push(index > position ? index - 1 : index);
    }
  });

  return { ingredients: rows.filter((_, index) => index !== position), changedRows: changed };
}

export function withRowSet(
  rows: readonly TrackMealIngredient[],
  changedRows: ReadonlySet<number>,
  position: number,
  replacement: TrackMealIngredient,
  isChanged: boolean
): { ingredients: TrackMealIngredient[]; changedRows: number[] } {
  const changed = new Set(changedRows);
  if (isChanged) {
    changed.add(position);
  } else {
    changed.delete(position);
  }

  return {
    ingredients: rows.map((row, index) => (index === position ? replacement : row)),
    changedRows: [...changed],
  };
}

export function withoutDeletedMeals(
  rows: readonly TrackMealIngredient[],
  liveMealIds: ReadonlySet<string>
): TrackMealIngredient[] {
  return rows.map((row) => {
    const { mealId, ...estimate } = row;

    return !mealId || liveMealIds.has(mealId)
      ? row
      : { ...estimate, carbs: digestibleCarbs(row.carbs, row.fiber ?? 0) };
  });
}

export function withTypedName(
  ingredients: readonly TrackMealIngredient[],
  name: string | undefined
): TrackMealIngredient[] {
  const typed = name?.trim();
  const single = singleFoodOf(ingredients);
  const oneDish = new Set(ingredients.map((row) => row.item?.index)).size === 1;

  return ingredients.map((row) => {
    if (!typed || row.mealId) {
      return row;
    }

    if (single) {
      return row.foodId
        ? row
        : { ...row, name: typed, ...(row.item ? { item: { ...row.item, name: typed } } : {}) };
    }

    return oneDish && row.item ? { ...row, item: { ...row.item, name: typed } } : row;
  });
}

export type ReplacementPlan = {
  grams: number;
  keepsGrams: boolean;
  tag: TrackMealItem | undefined;
  base: TrackMealIngredient;
  isOnlyDish: boolean;
};

export function planReplacement(
  rows: readonly TrackMealIngredient[],
  positions: readonly number[],
  portionGrams: number | undefined
): ReplacementPlan {
  const [first] = positions;
  const dish = wholeDishAt(rows, positions);
  const isOnlyDish = dish !== undefined && groupDishes(rows).length === 1;
  const override = isOnlyDish ? portionGrams : undefined;
  const grams = override ?? dishGrams(rows, positions);
  const original = rows[first].item;
  const tag = original && dish && override !== undefined ? { ...original, said: true } : original;
  const base: TrackMealIngredient =
    positions.length > 1
      ? {
          name: tag?.name ?? rows[first].name,
          grams,
          kcal: 0,
          protein: 0,
          carbs: 0,
          fat: 0,
          fiber: 0,
        }
      : { ...rows[first], grams, mealId: undefined };

  return {
    grams,
    keepsGrams: !dish?.tag || dish.tag.said || override !== undefined,
    tag,
    base,
    isOnlyDish,
  };
}

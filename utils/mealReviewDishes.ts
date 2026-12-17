import type { TrackMealIngredient, TrackMealItem } from '@/utils/coachAI';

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

export function withoutDeletedMeals(
  rows: readonly TrackMealIngredient[],
  liveMealIds: ReadonlySet<string>
): TrackMealIngredient[] {
  return rows.map((row) => {
    const { mealId, ...estimate } = row;

    return !mealId || liveMealIds.has(mealId)
      ? row
      : // An estimate's carbs are net of fiber, a saved meal's include it.
        { ...estimate, carbs: Math.max(0, row.carbs - (row.fiber ?? 0)) };
  });
}

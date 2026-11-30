export const FOUNDATION_FOODS_PROMPT_CAP = 1000;

export type FoundationFoodSource = { id: string; name: string };

export type FoundationFoodList = {
  listing: string;
  idByRef: ReadonlyMap<string, string>;
  count: number;
};

export type FoundationRefs = { idByRef: ReadonlyMap<string, string> };

function singleLine(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

function compare(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  return a > b ? 1 : 0;
}

export function buildFoundationFoodList(
  foods: readonly FoundationFoodSource[],
  cap: number = FOUNDATION_FOODS_PROMPT_CAP
): FoundationFoodList | null {
  const usable = foods
    .map((food) => ({ id: food.id, name: singleLine(food.name ?? '') }))
    .filter((food) => food.id && food.name)
    .sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id))
    .slice(0, Math.max(0, cap));
  if (usable.length === 0) {
    return null;
  }

  const idByRef = new Map<string, string>();
  const lines = usable.map((food, index) => {
    const reference = String(index + 1);
    idByRef.set(reference, food.id);

    return `${reference}|${food.name}`;
  });

  return { listing: lines.join('\n'), idByRef, count: usable.length };
}

export function foundationFoodIdFor(
  reference: unknown,
  refs: FoundationRefs | null
): string | null {
  if (!refs) {
    return null;
  }

  let text = '';
  if (typeof reference === 'number' && Number.isInteger(reference)) {
    text = String(reference);
  } else if (typeof reference === 'string') {
    text = reference.trim();
  }

  if (!/^\d{1,6}$/.test(text)) {
    return null;
  }

  return refs.idByRef.get(String(Number.parseInt(text, 10))) ?? null;
}

export function resolveFoundationRefs<T extends { foodId?: string }>(
  ingredients: readonly T[],
  refs: FoundationRefs | null
): T[] {
  if (!refs) {
    return [...ingredients];
  }

  return ingredients.map((ingredient) => {
    if (!('foodId' in ingredient)) {
      return ingredient;
    }

    const { foodId, ...rest } = ingredient;
    const id = foundationFoodIdFor(foodId, refs);

    return (id ? { ...rest, foodId: id } : rest) as T;
  });
}

export type MealsWithIngredients<I extends { foodId?: string }> = {
  meals?: ({ ingredients?: I[] } | null | undefined)[] | null;
};

export function resolveFoundationRefsInMeals<R extends MealsWithIngredients<{ foodId?: string }>>(
  response: R,
  refs: FoundationRefs | null
): R {
  if (!refs || !Array.isArray(response.meals)) {
    return response;
  }

  return {
    ...response,
    meals: response.meals.map((meal) =>
      meal && Array.isArray(meal.ingredients)
        ? { ...meal, ingredients: resolveFoundationRefs(meal.ingredients, refs) }
        : meal
    ),
  };
}

export const MAX_RECIPE_DEPTH = 5;

export type MealNutritionBasis = 'per_recipe' | 'per_serving' | 'per_gram';

export type SubrecipeBasis = MealNutritionBasis;

export type MealNutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export const ZERO_MEAL_NUTRIENTS: MealNutrients = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
};

export function scaleMealNutrients(nutrients: MealNutrients, scale: number): MealNutrients {
  return {
    calories: nutrients.calories * scale,
    protein: nutrients.protein * scale,
    carbs: nutrients.carbs * scale,
    fat: nutrients.fat * scale,
    fiber: nutrients.fiber * scale,
  };
}

export type RecipeFoodLine = {
  foodId: string;
  amount: number;
  portionId?: string;
  referenceGrams: number;
  nutrients?: MealNutrients;
};

export type RecipeSubrecipeLine = {
  subrecipeMealId: string;
  amountGrams: number;
};

export type RecipeNode = {
  preparedWeightGrams?: number | null;
  foodLines: readonly RecipeFoodLine[];
  subrecipes: readonly RecipeSubrecipeLine[];
};

export type RecipeGraph = ReadonlyMap<string, RecipeNode>;

export type FlatRecipeLine = RecipeFoodLine & {
  viaMealId: string;
  nutrients?: MealNutrients;
};

export type RecipeIssue = {
  kind: 'cycle' | 'depth' | 'missing';
  mealId: string;
};

export type FlatRecipe = {
  lines: FlatRecipeLine[];
  rawGrams: number;
  issues: RecipeIssue[];
};

function finiteNonNegative(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function rawRecipeGrams(node: RecipeNode): number {
  const foods = node.foodLines.reduce(
    (sum, line) => sum + finiteNonNegative(line.referenceGrams),
    0
  );
  const nested = node.subrecipes.reduce(
    (sum, line) => sum + finiteNonNegative(line.amountGrams),
    0
  );

  return foods + nested;
}

export function recipeReferenceGrams(node: RecipeNode): number {
  const prepared = node.preparedWeightGrams;
  if (prepared != null && Number.isFinite(prepared) && prepared > 0) {
    return prepared;
  }

  return rawRecipeGrams(node);
}

export function recipeEdges(graph: RecipeGraph): Map<string, string[]> {
  const edges = new Map<string, string[]>();
  for (const [mealId, node] of graph) {
    edges.set(
      mealId,
      node.subrecipes.map((line) => line.subrecipeMealId)
    );
  }

  return edges;
}

export function wouldCreateCycle(
  parentId: string,
  candidateId: string,
  edges: ReadonlyMap<string, readonly string[]>
): boolean {
  if (parentId === candidateId) {
    return true;
  }

  const seen = new Set<string>();
  const stack = [candidateId];
  while (stack.length > 0) {
    const current = stack.pop() as string;
    if (current === parentId) {
      return true;
    }

    if (seen.has(current)) {
      continue;
    }

    seen.add(current);
    for (const child of edges.get(current) ?? []) {
      stack.push(child);
    }
  }

  return false;
}

export function recipeDepth(rootId: string, graph: RecipeGraph): number {
  const walk = (mealId: string, path: ReadonlySet<string>): number => {
    const node = graph.get(mealId);
    if (!node || node.subrecipes.length === 0) {
      return 0;
    }

    let deepest = 0;
    for (const line of node.subrecipes) {
      if (path.has(line.subrecipeMealId)) {
        continue;
      }

      const next = new Set(path);
      next.add(line.subrecipeMealId);
      deepest = Math.max(deepest, 1 + walk(line.subrecipeMealId, next));
    }

    return deepest;
  };

  return walk(rootId, new Set([rootId]));
}

export function longestRecipeChain(edges: ReadonlyMap<string, readonly string[]>): number {
  const memo = new Map<string, number>();

  const depthOf = (mealId: string, path: ReadonlySet<string>): number => {
    const cached = memo.get(mealId);
    if (cached !== undefined) {
      return cached;
    }

    let deepest = 0;
    for (const child of edges.get(mealId) ?? []) {
      if (path.has(child)) {
        continue;
      }

      deepest = Math.max(deepest, 1 + depthOf(child, new Set([...path, child])));
    }

    memo.set(mealId, deepest);
    return deepest;
  };

  let longest = 0;
  for (const mealId of edges.keys()) {
    longest = Math.max(longest, depthOf(mealId, new Set([mealId])));
  }

  return longest;
}

export function flattenRecipe(rootId: string, graph: RecipeGraph): FlatRecipe {
  const root = graph.get(rootId);
  if (!root) {
    return { lines: [], rawGrams: 0, issues: [{ kind: 'missing', mealId: rootId }] };
  }

  const lines: FlatRecipeLine[] = [];
  const issues: RecipeIssue[] = [];

  const visit = (
    mealId: string,
    node: RecipeNode,
    scale: number,
    path: ReadonlySet<string>,
    depth: number
  ) => {
    for (const line of node.foodLines) {
      lines.push({
        foodId: line.foodId,
        amount: line.amount * scale,
        portionId: line.portionId,
        referenceGrams: line.referenceGrams * scale,
        viaMealId: mealId,
        ...(line.nutrients ? { nutrients: scaleMealNutrients(line.nutrients, scale) } : {}),
      });
    }

    for (const nested of node.subrecipes) {
      const childId = nested.subrecipeMealId;
      if (path.has(childId)) {
        issues.push({ kind: 'cycle', mealId: childId });
        continue;
      }

      if (depth + 1 > MAX_RECIPE_DEPTH) {
        issues.push({ kind: 'depth', mealId: childId });
        continue;
      }

      const child = graph.get(childId);
      if (!child) {
        issues.push({ kind: 'missing', mealId: childId });
        continue;
      }

      const reference = recipeReferenceGrams(child);
      const childScale =
        reference > 0 ? (finiteNonNegative(nested.amountGrams) / reference) * scale : 0;
      const nextPath = new Set(path);
      nextPath.add(childId);
      visit(childId, child, childScale, nextPath, depth + 1);
    }
  };

  visit(rootId, root, 1, new Set([rootId]), 0);

  return { lines, rawGrams: rawRecipeGrams(root), issues };
}

export function sumFlatRecipeNutrients(lines: readonly FlatRecipeLine[]): MealNutrients {
  const total = { ...ZERO_MEAL_NUTRIENTS };
  for (const line of lines) {
    if (!line.nutrients) {
      continue;
    }

    total.calories += line.nutrients.calories;
    total.protein += line.nutrients.protein;
    total.carbs += line.nutrients.carbs;
    total.fat += line.nutrients.fat;
    total.fiber += line.nutrients.fiber;
  }

  return total;
}

export function subrecipeAmountGrams(input: {
  basis: SubrecipeBasis;
  amount: number;
  referenceGrams: number;
  recipeServingsCount?: number | null;
  servingGrams?: number | null;
}): number {
  const amount = finiteNonNegative(input.amount);
  if (input.basis === 'per_serving') {
    return (input.referenceGrams * amount) / Math.max(1, input.recipeServingsCount ?? 1);
  }

  if (input.basis === 'per_gram') {
    return amount * Math.max(1, input.servingGrams ?? 1);
  }

  return amount;
}

export function subrecipeDisplayAmount(input: {
  basis: SubrecipeBasis;
  amountGrams: number;
  referenceGrams: number;
  recipeServingsCount?: number | null;
  servingGrams?: number | null;
}): number {
  const grams = finiteNonNegative(input.amountGrams);
  if (input.basis === 'per_serving') {
    return input.referenceGrams > 0
      ? (grams * Math.max(1, input.recipeServingsCount ?? 1)) / input.referenceGrams
      : 0;
  }

  if (input.basis === 'per_gram') {
    return grams / Math.max(1, input.servingGrams ?? 1);
  }

  return grams;
}

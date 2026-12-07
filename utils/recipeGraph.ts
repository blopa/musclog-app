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
};

export type RecipeTree = {
  mealId: string;
  scale: number;
  node: RecipeNode;
  children: { line: RecipeSubrecipeLine; tree: RecipeTree | null }[];
};

export type RecipeIssue = {
  kind: 'cycle' | 'depth' | 'missing';
  mealId: string;
};

export type FlatRecipe = {
  lines: FlatRecipeLine[];
  rawGrams: number;
  issues: RecipeIssue[];
  tree: RecipeTree | null;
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

function expandRecipe(
  mealId: string,
  node: RecipeNode,
  scale: number,
  path: ReadonlySet<string>,
  graph: RecipeGraph,
  issues: RecipeIssue[]
): RecipeTree {
  const children = node.subrecipes.map((line) => {
    const childId = line.subrecipeMealId;
    if (path.has(childId)) {
      issues.push({ kind: 'cycle', mealId: childId });
      return { line, tree: null };
    }

    if (path.size > MAX_RECIPE_DEPTH) {
      issues.push({ kind: 'depth', mealId: childId });
      return { line, tree: null };
    }

    const child = graph.get(childId);
    if (!child) {
      issues.push({ kind: 'missing', mealId: childId });
      return { line, tree: null };
    }

    const reference = recipeReferenceGrams(child);
    const childScale =
      reference > 0 ? (finiteNonNegative(line.amountGrams) / reference) * scale : 0;

    return {
      line,
      tree: expandRecipe(childId, child, childScale, new Set(path).add(childId), graph, issues),
    };
  });

  return { mealId, scale, node, children };
}

function collectLines(tree: RecipeTree, lines: FlatRecipeLine[]): FlatRecipeLine[] {
  for (const line of tree.node.foodLines) {
    lines.push({
      foodId: line.foodId,
      amount: line.amount * tree.scale,
      portionId: line.portionId,
      referenceGrams: line.referenceGrams * tree.scale,
      viaMealId: tree.mealId,
      ...(line.nutrients ? { nutrients: scaleMealNutrients(line.nutrients, tree.scale) } : {}),
    });
  }

  for (const child of tree.children) {
    if (child.tree) {
      collectLines(child.tree, lines);
    }
  }

  return lines;
}

export function flattenRecipe(rootId: string, graph: RecipeGraph): FlatRecipe {
  const root = graph.get(rootId);
  if (!root) {
    return { lines: [], rawGrams: 0, issues: [{ kind: 'missing', mealId: rootId }], tree: null };
  }

  const issues: RecipeIssue[] = [];
  const tree = expandRecipe(rootId, root, 1, new Set([rootId]), graph, issues);

  return { lines: collectLines(tree, []), rawGrams: rawRecipeGrams(root), issues, tree };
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

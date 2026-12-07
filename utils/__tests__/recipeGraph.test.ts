import {
  flattenRecipe,
  longestRecipeChain,
  MAX_RECIPE_DEPTH,
  type RecipeGraph,
  type RecipeNode,
  rawRecipeGrams,
  recipeReferenceGrams,
  subrecipeAmountGrams,
  subrecipeDisplayAmount,
  wouldCreateCycle,
} from '@/utils/recipeGraph';

function food(foodId: string, grams: number, portionId?: string) {
  return { foodId, amount: grams, portionId, referenceGrams: grams };
}

function node(partial: Partial<RecipeNode> = {}): RecipeNode {
  return { foodLines: [], subrecipes: [], ...partial };
}

describe('recipe reference grams', () => {
  it('uses the prepared weight when it is set and positive', () => {
    expect(
      recipeReferenceGrams(node({ preparedWeightGrams: 800, foodLines: [food('a', 1000)] }))
    ).toBe(800);
  });

  it('falls back to the raw gram lines, nested recipes included', () => {
    const sauce = node({
      foodLines: [food('tomato', 800), food('oil', 14)],
      subrecipes: [{ subrecipeMealId: 'stock', amountGrams: 200 }],
    });

    expect(rawRecipeGrams(sauce)).toBe(1014);
    expect(recipeReferenceGrams(sauce)).toBe(1014);
    expect(recipeReferenceGrams(node({ preparedWeightGrams: 0, foodLines: [food('a', 50)] }))).toBe(
      50
    );
    expect(recipeReferenceGrams(node({ preparedWeightGrams: null }))).toBe(0);
  });
});

describe('wouldCreateCycle', () => {
  const edges = new Map<string, string[]>([
    ['chili', ['sauce']],
    ['sauce', ['stock']],
    ['stock', []],
  ]);

  it('refuses a recipe inside itself', () => {
    expect(wouldCreateCycle('sauce', 'sauce', edges)).toBe(true);
  });

  it('refuses a candidate that already contains the parent, directly or deeper', () => {
    expect(wouldCreateCycle('sauce', 'chili', edges)).toBe(true);
    expect(wouldCreateCycle('stock', 'chili', edges)).toBe(true);
  });

  it('allows an unrelated candidate and one that is only below the parent', () => {
    expect(wouldCreateCycle('chili', 'stock', edges)).toBe(false);
    expect(wouldCreateCycle('stock', 'other', edges)).toBe(false);
  });

  it('terminates on data that already contains a loop', () => {
    const looped = new Map<string, string[]>([
      ['a', ['b']],
      ['b', ['a']],
    ]);

    expect(wouldCreateCycle('c', 'a', looped)).toBe(false);
  });
});

describe('longestRecipeChain', () => {
  it('counts nesting levels and ignores loops', () => {
    expect(longestRecipeChain(new Map())).toBe(0);
    expect(
      longestRecipeChain(
        new Map([
          ['a', ['b']],
          ['b', ['c']],
          ['c', []],
        ])
      )
    ).toBe(2);
    expect(
      longestRecipeChain(
        new Map([
          ['a', ['b']],
          ['b', ['a']],
        ])
      )
    ).toBe(1);
  });
});

describe('flattenRecipe', () => {
  it('returns the direct lines unchanged for a recipe with no nesting', () => {
    const graph: RecipeGraph = new Map([
      ['plain', node({ foodLines: [food('a', 100), food('b', 50)] })],
    ]);
    const flat = flattenRecipe('plain', graph);

    expect(flat.issues).toEqual([]);
    expect(flat.rawGrams).toBe(150);
    expect(flat.lines.map((line) => [line.foodId, line.amount, line.viaMealId])).toEqual([
      ['a', 100, 'plain'],
      ['b', 50, 'plain'],
    ]);
  });

  it('scales a nested recipe by the grams used over its finished weight', () => {
    const graph: RecipeGraph = new Map([
      [
        'chili',
        node({
          foodLines: [food('beans', 400)],
          subrecipes: [{ subrecipeMealId: 'sauce', amountGrams: 1100 }],
        }),
      ],
      [
        'sauce',
        node({ preparedWeightGrams: 2200, foodLines: [food('tomato', 2000), food('oil', 100)] }),
      ],
    ]);
    const flat = flattenRecipe('chili', graph);

    expect(flat.rawGrams).toBe(1500);
    const tomato = flat.lines.find((line) => line.foodId === 'tomato');
    expect(tomato?.amount).toBeCloseTo(1000);
    expect(tomato?.viaMealId).toBe('sauce');
    expect(flat.lines.find((line) => line.foodId === 'oil')?.amount).toBeCloseTo(50);
    expect(flat.lines.find((line) => line.foodId === 'beans')?.amount).toBe(400);
  });

  it('keeps the portion id and scales its count', () => {
    const graph: RecipeGraph = new Map([
      ['top', node({ subrecipes: [{ subrecipeMealId: 'inner', amountGrams: 50 }] })],
      [
        'inner',
        node({ foodLines: [{ foodId: 'x', amount: 2, portionId: 'p1', referenceGrams: 100 }] }),
      ],
    ]);
    const flat = flattenRecipe('top', graph);

    expect(flat.lines).toEqual([
      { foodId: 'x', amount: 1, portionId: 'p1', referenceGrams: 50, viaMealId: 'inner' },
    ]);
  });

  it('compounds the scale through two levels', () => {
    const graph: RecipeGraph = new Map([
      ['a', node({ subrecipes: [{ subrecipeMealId: 'b', amountGrams: 100 }] })],
      [
        'b',
        node({
          foodLines: [food('f', 100)],
          subrecipes: [{ subrecipeMealId: 'c', amountGrams: 50 }],
        }),
      ],
      ['c', node({ foodLines: [food('g', 100)] })],
    ]);
    const flat = flattenRecipe('a', graph);

    expect(flat.lines.find((line) => line.foodId === 'f')?.amount).toBeCloseTo(200 / 3);
    expect(flat.lines.find((line) => line.foodId === 'g')?.amount).toBeCloseTo(100 / 3);
  });

  it('reports a missing recipe and keeps the rest', () => {
    const graph: RecipeGraph = new Map([
      [
        'chili',
        node({
          foodLines: [food('beans', 100)],
          subrecipes: [{ subrecipeMealId: 'gone', amountGrams: 100 }],
        }),
      ],
    ]);
    const flat = flattenRecipe('chili', graph);

    expect(flat.lines).toHaveLength(1);
    expect(flat.issues).toEqual([{ kind: 'missing', mealId: 'gone' }]);
    expect(flattenRecipe('nothing', graph).issues).toEqual([
      { kind: 'missing', mealId: 'nothing' },
    ]);
  });

  it('stops at a cycle in restored data', () => {
    const graph: RecipeGraph = new Map([
      [
        'a',
        node({
          foodLines: [food('f', 10)],
          subrecipes: [{ subrecipeMealId: 'b', amountGrams: 10 }],
        }),
      ],
      [
        'b',
        node({
          foodLines: [food('g', 10)],
          subrecipes: [{ subrecipeMealId: 'a', amountGrams: 10 }],
        }),
      ],
    ]);
    const flat = flattenRecipe('a', graph);

    expect(flat.issues).toEqual([{ kind: 'cycle', mealId: 'a' }]);
    expect(flat.lines.map((line) => line.foodId).sort()).toEqual(['f', 'g']);
  });

  it('stops past the depth limit', () => {
    const graph = new Map<string, RecipeNode>();
    const count = MAX_RECIPE_DEPTH + 3;
    for (let index = 0; index < count; index += 1) {
      graph.set(
        `r${index}`,
        node({
          foodLines: [food(`f${index}`, 10)],
          subrecipes:
            index + 1 < count ? [{ subrecipeMealId: `r${index + 1}`, amountGrams: 10 }] : [],
        })
      );
    }

    const flat = flattenRecipe('r0', graph);

    expect(flat.issues.map((issue) => issue.kind)).toEqual(['depth']);
    expect(flat.lines).toHaveLength(MAX_RECIPE_DEPTH + 1);
  });

  it('exposes the expanded tree with each nested recipe scaled and a cut child left empty', () => {
    const graph: RecipeGraph = new Map([
      [
        'a',
        node({
          subrecipes: [
            { subrecipeMealId: 'b', amountGrams: 50 },
            { subrecipeMealId: 'gone', amountGrams: 10 },
          ],
        }),
      ],
      ['b', node({ foodLines: [food('f', 100)] })],
    ]);
    const { tree } = flattenRecipe('a', graph);

    expect(tree?.children.map((child) => child.line.subrecipeMealId)).toEqual(['b', 'gone']);
    expect(tree?.children[0].tree?.scale).toBeCloseTo(0.5);
    expect(tree?.children[1].tree).toBeNull();
    expect(flattenRecipe('nothing', graph).tree).toBeNull();
  });

  it('drops the lines of a nested recipe that weighs nothing instead of dividing by zero', () => {
    const graph: RecipeGraph = new Map([
      ['top', node({ subrecipes: [{ subrecipeMealId: 'empty', amountGrams: 100 }] })],
      ['empty', node()],
    ]);

    expect(flattenRecipe('top', graph).lines).toEqual([]);
  });
});

describe('sub-recipe amounts', () => {
  it('treats a per-recipe amount as grams', () => {
    expect(subrecipeAmountGrams({ basis: 'per_recipe', amount: 1100, referenceGrams: 2200 })).toBe(
      1100
    );
  });

  it('converts servings of a per-serving recipe to grams and back', () => {
    const grams = subrecipeAmountGrams({
      basis: 'per_serving',
      amount: 2,
      referenceGrams: 2000,
      recipeServingsCount: 8,
    });

    expect(grams).toBe(500);
    expect(
      subrecipeDisplayAmount({
        basis: 'per_serving',
        amountGrams: grams,
        referenceGrams: 2000,
        recipeServingsCount: 8,
      })
    ).toBe(2);
  });

  it('converts servings of a by-grams recipe', () => {
    expect(
      subrecipeAmountGrams({ basis: 'per_gram', amount: 3, referenceGrams: 900, servingGrams: 150 })
    ).toBe(450);
    expect(
      subrecipeDisplayAmount({
        basis: 'per_gram',
        amountGrams: 450,
        referenceGrams: 900,
        servingGrams: 150,
      })
    ).toBe(3);
  });

  it('never returns NaN for bad input', () => {
    expect(
      subrecipeAmountGrams({ basis: 'per_serving', amount: Number.NaN, referenceGrams: 100 })
    ).toBe(0);
    expect(
      subrecipeDisplayAmount({ basis: 'per_serving', amountGrams: 10, referenceGrams: 0 })
    ).toBe(0);
  });
});

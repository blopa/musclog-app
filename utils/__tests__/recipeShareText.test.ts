import { formatRecipeLines, type RecipeTextFormat } from '@/utils/recipeShareText';

const format: RecipeTextFormat = {
  food: ({ name, grams }) => `${grams} g ${name}`,
  volume: ({ name, grams, enteredAmount, enteredUnit }) =>
    `${enteredAmount} ${enteredUnit} ${name} (${grams} g)`,
  subrecipe: ({ name, grams }) => `${grams} g ${name} (recipe)`,
};

describe('formatRecipeLines', () => {
  it('writes a plain food as grams and a volume entry with its weight', () => {
    expect(
      formatRecipeLines(
        [
          { kind: 'food', name: 'Lentils', grams: 200 },
          {
            kind: 'food',
            name: 'Olive oil',
            grams: 13.8,
            enteredUnit: 'tbsp',
            enteredAmount: 1,
          },
        ],
        format
      )
    ).toEqual(['200 g Lentils', '1 tbsp Olive oil (13.8 g)']);
  });

  it('writes a nested recipe as one line followed by its own ingredients, indented', () => {
    expect(
      formatRecipeLines(
        [
          {
            kind: 'subrecipe',
            name: 'Spaghetti sauce',
            grams: 1100,
            children: [
              { kind: 'food', name: 'Tomatoes', grams: 800 },
              {
                kind: 'subrecipe',
                name: 'Soffritto',
                grams: 100,
                children: [{ kind: 'food', name: 'Onion', grams: 60 }],
              },
            ],
          },
          { kind: 'food', name: 'Beans', grams: 400 },
        ],
        format
      )
    ).toEqual([
      '1100 g Spaghetti sauce (recipe)',
      '  800 g Tomatoes',
      '  100 g Soffritto (recipe)',
      '    60 g Onion',
      '400 g Beans',
    ]);
  });

  it('treats an entered unit without an amount as plain grams', () => {
    expect(
      formatRecipeLines(
        [{ kind: 'food', name: 'Milk', grams: 250, enteredUnit: 'ml', enteredAmount: 0 }],
        format
      )
    ).toEqual(['250 g Milk']);
  });

  it('answers nothing for a recipe with no lines', () => {
    expect(formatRecipeLines([], format)).toEqual([]);
    expect(formatRecipeLines([{ kind: 'subrecipe', name: 'Empty', grams: 10 }], format)).toEqual([
      '10 g Empty (recipe)',
    ]);
  });
});

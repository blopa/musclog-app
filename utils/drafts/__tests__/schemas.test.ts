import { mealDraftSchema } from '@/utils/drafts/schemas';

const baseDraft = {
  mealName: 'Bowl',
  mealDescription: '',
  nutritionBasis: 'per_recipe',
  recipeServingsCount: 2,
  defaultPortionName: 'Serving',
  servingGrams: 250,
  saveToMyMeals: true,
  isFavorite: false,
  amount: 1,
};

const foodIngredient = {
  kind: 'food',
  localId: 'row-1',
  mealFoodId: 'meal-food-1',
  foodId: 'food-1',
  name: 'Oats',
  amount: 80,
  referenceGrams: 100,
  calories: 300,
  protein: 10,
  carbs: 54,
  fat: 5,
  fiber: 8,
  sugar: 1,
  saturatedFat: 1,
  sodium: 2,
  alcohol: 0,
  potassium: 3,
  magnesium: 4,
  zinc: 5,
  isPerServing: false,
  portionId: 'portion-1',
  enteredUnit: 'cup',
  enteredAmount: 0.5,
  foodGramsPerMl: 0.6,
  gramsPerMl: 0.55,
};

const subrecipeIngredient = {
  kind: 'subrecipe',
  localId: 'sub-1',
  subrecipeRowId: 'sub-row-1',
  subrecipeMealId: 'meal-2',
  name: 'Sauce',
  isDeleted: false,
  amount: 50,
  referenceGrams: 50,
  calories: 90,
  protein: 1,
  carbs: 5,
  fat: 7,
  fiber: 0,
  sugar: 2,
  saturatedFat: 1,
  sodium: 100,
  alcohol: 0,
  potassium: 0,
  magnesium: 0,
  zinc: 0,
  recipeReferenceGrams: 200,
  recipeBasis: 'per_recipe',
  recipeServingsCount: 4,
  servingGrams: 50,
};

describe('mealDraftSchema ingredients', () => {
  it('round-trips a full food ingredient and a full subrecipe ingredient unchanged', () => {
    const draft = { ...baseDraft, ingredients: [foodIngredient, subrecipeIngredient] };

    expect(mealDraftSchema.parse(draft)).toEqual(draft);
  });

  it('reads optional fields stored as null as absent', () => {
    const stored = {
      ...baseDraft,
      ingredients: [
        {
          ...foodIngredient,
          mealFoodId: null,
          portionId: null,
          enteredUnit: null,
          enteredAmount: null,
          foodGramsPerMl: null,
          gramsPerMl: null,
          sugar: null,
        },
        { ...subrecipeIngredient, subrecipeRowId: null, servingGrams: null, zinc: null },
      ],
    };

    const [food, subrecipe] = mealDraftSchema.parse(stored).ingredients;

    expect(food).toMatchObject({ kind: 'food', foodGramsPerMl: null });
    expect(food.kind === 'food' && food.portionId).toBeUndefined();
    expect(food.kind === 'food' && food.enteredUnit).toBeUndefined();
    expect(food.sugar).toBeUndefined();
    expect(subrecipe.kind === 'subrecipe' && subrecipe.servingGrams).toBeUndefined();
    expect(subrecipe.zinc).toBeUndefined();
  });

  it('rejects a wrong type in an optional field', () => {
    const draft = {
      ...baseDraft,
      ingredients: [{ ...foodIngredient, gramsPerMl: 'x' }],
    };

    expect(mealDraftSchema.safeParse(draft).success).toBe(false);
  });

  it('rejects a volume unit that is not a known unit', () => {
    const draft = {
      ...baseDraft,
      ingredients: [{ ...foodIngredient, enteredUnit: 'bucket' }],
    };

    expect(mealDraftSchema.safeParse(draft).success).toBe(false);
  });
});

describe('mealDraftSchema favourite flag', () => {
  it('reads a draft stored before the favourite flag existed as not a favourite', () => {
    const { isFavorite: _unused, ...legacyDraft } = baseDraft;

    expect(mealDraftSchema.parse({ ...legacyDraft, ingredients: [] }).isFavorite).toBe(false);
  });

  it('keeps a stored favourite flag', () => {
    expect(
      mealDraftSchema.parse({ ...baseDraft, isFavorite: true, ingredients: [] }).isFavorite
    ).toBe(true);
  });
});

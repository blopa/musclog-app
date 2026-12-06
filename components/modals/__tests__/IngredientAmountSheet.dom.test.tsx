import { fireEvent, render, screen } from '@testing-library/react';

import { IngredientAmountSheet } from '@/components/modals/IngredientAmountSheet';
import type {
  FoodIngredient,
  Ingredient,
  SubrecipeIngredient,
} from '@/hooks/useEditMealIngredients';
import { gramsPerUnit } from '@/utils/foodAmountEntry';

jest.mock('expo-local-authentication', () => ({}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('react-i18next', () => {
  const translate = (key: string, options?: Record<string, string>) =>
    options ? `${key}|${Object.values(options).join('|')}` : key;
  const value = {
    t: translate,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});

const APPLY = 'food.createMeal.amountSheet.apply';

function foodIngredient(overrides: Partial<FoodIngredient> = {}): FoodIngredient {
  return {
    kind: 'food',
    localId: 'row-1',
    name: 'Olive oil',
    foodId: 'food-1',
    amount: 100,
    referenceGrams: 100,
    isPerServing: false,
    calories: 130,
    protein: 0,
    carbs: 0,
    fat: 14,
    fiber: 0,
    foodGramsPerMl: 1,
    ...overrides,
  };
}

function subrecipeIngredient(overrides: Partial<SubrecipeIngredient> = {}): SubrecipeIngredient {
  return {
    kind: 'subrecipe',
    localId: 'sub-1',
    name: 'Tomato sauce',
    subrecipeMealId: 'meal-1',
    isDeleted: false,
    amount: 200,
    referenceGrams: 200,
    recipeReferenceGrams: 800,
    recipeBasis: 'per_recipe',
    recipeServingsCount: 1,
    calories: 80,
    protein: 2,
    carbs: 10,
    fat: 3,
    fiber: 2,
    ...overrides,
  };
}

function renderSheet(ingredient: Ingredient | null, onSave = jest.fn(), onClose = jest.fn()) {
  render(<IngredientAmountSheet ingredient={ingredient} onClose={onClose} onSave={onSave} />);
  return { onSave, onClose };
}

describe('IngredientAmountSheet', () => {
  it('renders nothing when there is no ingredient', () => {
    renderSheet(null);

    expect(screen.queryByText(APPLY)).toBeNull();
    expect(screen.queryByTestId('ingredient-amount-input')).toBeNull();
  });

  it('saves a food unchanged when the amount is not edited', () => {
    const ingredient = foodIngredient();
    const { onSave } = renderSheet(ingredient);

    expect(screen.getByTestId('ingredient-amount-input')).toBeTruthy();
    fireEvent.click(screen.getByText(APPLY));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      localId: 'row-1',
      amount: 100,
      calories: 130,
    });
  });

  it('keeps the grams and records the cup count when a volume unit is picked', () => {
    const ingredient = foodIngredient();
    const { onSave } = renderSheet(ingredient);

    fireEvent.click(screen.getByTestId('amount-unit-cup'));
    fireEvent.click(screen.getByText(APPLY));

    const grams = gramsPerUnit(1, 'cup', 'metric');
    const saved = onSave.mock.calls[0][0];
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(saved.enteredUnit).toBe('cup');
    expect(saved.enteredAmount).toBeCloseTo(100 / grams, 3);
    expect(saved.amount).toBe(100);
    expect(saved.calories).toBe(130);
  });

  it('rescales nutrients by the ratio of the new grams to the starting grams', () => {
    const { onSave } = renderSheet(foodIngredient());

    fireEvent.click(screen.getByLabelText('common.increaseValue'));
    fireEvent.click(screen.getByText(APPLY));

    const saved = onSave.mock.calls[0][0];
    expect(saved.amount).toBeGreaterThan(100);
    expect(saved.calories).toBeCloseTo((130 * saved.amount) / 100, 1);
    expect(saved.fat).toBeCloseTo((14 * saved.amount) / 100, 1);
  });

  it('drops the entered unit when the person goes back to grams', () => {
    const { onSave } = renderSheet(foodIngredient());

    fireEvent.click(screen.getByTestId('amount-unit-cup'));
    fireEvent.click(screen.getByTestId('amount-unit-mass'));
    fireEvent.click(screen.getByText(APPLY));

    const saved = onSave.mock.calls[0][0];
    expect(saved.amount).toBe(100);
    expect(saved.enteredUnit).toBeUndefined();
  });

  it('shows the recipe hint and no unit chips for a sub-recipe', () => {
    renderSheet(subrecipeIngredient());

    expect(screen.getByText('food.createMeal.amountSheet.recipeHint')).toBeTruthy();
    expect(screen.queryByTestId('amount-unit-mass')).toBeNull();
    expect(screen.queryByTestId('amount-unit-cup')).toBeNull();
  });
});

import { fireEvent, render, screen } from '@testing-library/react';

import { RecipeAmountInput } from '@/components/nutrition/RecipeAmountInput';
import { subrecipeAmountGrams } from '@/utils/recipeGraph';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric' }),
}));
jest.mock('react-i18next', () => {
  const value = {
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});

describe('RecipeAmountInput', () => {
  it('reports grams when a per-recipe amount is incremented', () => {
    const onChange = jest.fn();
    render(
      <RecipeAmountInput
        label="Amount"
        basis="per_recipe"
        referenceGrams={500}
        recipeServingsCount={4}
        amountGrams={200}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByLabelText('common.increaseValue'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toBeGreaterThan(200);
  });

  it('shows servings for a per-serving recipe and converts a step to grams', () => {
    const onChange = jest.fn();
    render(
      <RecipeAmountInput
        label="Amount"
        basis="per_serving"
        referenceGrams={800}
        recipeServingsCount={4}
        amountGrams={200}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByLabelText('common.increaseValue'));

    const expected = subrecipeAmountGrams({
      basis: 'per_serving',
      amount: 1.5,
      referenceGrams: 800,
      recipeServingsCount: 4,
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(expected);
  });
});

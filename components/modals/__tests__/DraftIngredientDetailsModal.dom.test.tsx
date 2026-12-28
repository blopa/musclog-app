import { resetMealReviewMocks } from './mealReviewMocks';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

jest.mock('@/components/modals/EditFoodModal', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/theme/Button', () => ({ Button: () => null }));

const { DraftIngredientDetailsModal } = jest.requireActual<
  typeof import('@/components/modals/DraftIngredientDetailsModal')
>('@/components/modals/DraftIngredientDetailsModal');

const draft = {
  name: 'Red wine',
  grams: 150,
  nutritionPer100g: { calories: 17, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  origin: {},
  sourceLabel: 'food.estimateReview.estimate',
};

const renderDetails = (tableName?: string) =>
  render(
    <DraftIngredientDetailsModal
      initial={draft}
      onClose={jest.fn()}
      onApply={jest.fn()}
      onReplace={(current) => ({ ...current, sourceLabel: 'food.estimateReview.yourFood' })}
      gramsRange={[1, 5000]}
      maxNameLength={200}
      tableName={tableName}
    />
  );

describe('DraftIngredientDetailsModal food table entry', () => {
  beforeEach(resetMealReviewMocks);

  it('names the entry next to Replace food and drops it once the food is replaced', async () => {
    renderDetails('Vinegar, red wine');

    expect(screen.getByText('Vinegar, red wine')).toBeTruthy();

    fireEvent.click(screen.getByText('food.estimateReview.replaceIngredient'));
    fireEvent.click(screen.getByText('pick'));

    await waitFor(() => expect(screen.queryByText('Vinegar, red wine')).toBeNull());
  });

  it('names no entry for a row that has none', () => {
    renderDetails();

    expect(screen.queryByText('Vinegar, red wine')).toBeNull();
  });
});

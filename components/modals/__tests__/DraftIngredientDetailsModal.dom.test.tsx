import { resetMealReviewMocks } from './mealReviewMocks';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

jest.mock('@/components/modals/EditFoodModal', () => ({
  __esModule: true,
  default: (props: {
    onSaveDraft: (updates: { calories: number }) => void;
    onClose: () => void;
  }) => (
    <button
      onClick={() => {
        props.onSaveDraft({ calories: 99 });
        props.onClose();
      }}
    >
      save-nutrients
    </button>
  ),
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));

const { DraftIngredientDetailsModal } = jest.requireActual<
  typeof import('@/components/modals/DraftIngredientDetailsModal')
>('@/components/modals/DraftIngredientDetailsModal');

const draft = {
  name: 'Red wine',
  grams: 150,
  nutritionPer100g: { calories: 17, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  origin: {},
  sourceLabel: 'Vinegar, red wine',
};

const renderDetails = (onApply = jest.fn()) =>
  render(
    <DraftIngredientDetailsModal
      initial={draft}
      onClose={jest.fn()}
      onApply={onApply}
      onReplace={(current) => ({ ...current, sourceLabel: 'food.estimateReview.yourFood' })}
      gramsRange={[1, 5000]}
      maxNameLength={200}
    />
  );

const appliedSourceLabel = (onApply: jest.Mock) =>
  (onApply.mock.calls[onApply.mock.calls.length - 1][0] as { sourceLabel: string }).sourceLabel;

describe('DraftIngredientDetailsModal food table entry', () => {
  beforeEach(resetMealReviewMocks);

  it('keeps the table entry as the source until the food is replaced', () => {
    const onApply = jest.fn();
    renderDetails(onApply);

    expect(screen.getByText('Vinegar, red wine')).toBeTruthy();
    fireEvent.click(screen.getByText('food.estimateReview.applyChanges'));

    expect(appliedSourceLabel(onApply)).toBe('Vinegar, red wine');
  });

  it('drops the table entry once the food is replaced', async () => {
    const onApply = jest.fn();
    renderDetails(onApply);

    fireEvent.click(screen.getByText('food.estimateReview.replaceIngredient'));
    fireEvent.click(screen.getByText('pick'));

    await waitFor(() => expect(screen.queryByText('Vinegar, red wine')).toBeNull());
    expect(screen.getByText('food.estimateReview.yourFood')).toBeTruthy();
    fireEvent.click(screen.getByText('food.estimateReview.applyChanges'));

    expect(appliedSourceLabel(onApply)).toBe('food.estimateReview.yourFood');
  });

  it('drops the table entry once its nutrients are edited by hand', () => {
    const onApply = jest.fn();
    renderDetails(onApply);

    fireEvent.click(screen.getByText('edit-food'));
    fireEvent.click(screen.getByText('save-nutrients'));
    fireEvent.click(screen.getByText('food.estimateReview.applyChanges'));

    expect(appliedSourceLabel(onApply)).toBe('food.estimateReview.estimate');
  });
});

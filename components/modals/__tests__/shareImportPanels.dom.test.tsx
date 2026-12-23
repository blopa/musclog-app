import { fireEvent, render, screen } from '@testing-library/react';

import { MealShareReview } from '@/components/optical/MealShareReview';
import { ShareSavedView } from '@/components/optical/ShareSavedView';
import { resolveShareImportPanel } from '@/components/modals/shareImportPanels';
import type { MealShareEnvelope } from '@/utils/share/shareEnvelope';

jest.mock('@/components/optical/MealShareReview', () => ({
  MealShareReview: () => null,
}));
jest.mock('@/components/optical/OpticalFoodSharePreview', () => ({
  OpticalFoodSharePreview: () => null,
}));
jest.mock('@/components/optical/OpticalNutritionDaySharePreview', () => ({
  OpticalNutritionDaySharePreview: () => null,
}));
jest.mock('@/components/planReview/WorkoutShareReview', () => ({
  WorkoutShareReview: () => null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/shareSavedSentence', () => ({
  shareSavedSentence: () => ({ text: 'saved' }),
}));
jest.mock('@/components/optical/ShareSavedView', () => ({
  ShareSavedView: () => null,
}));

const t = ((key: string) => key) as unknown as Parameters<typeof resolveShareImportPanel>[0]['t'];

function mealEnvelope(): MealShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'meal',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'meals',
    rootId: 'meal-1',
    records: { meals: [{ id: 'meal-1', name: 'Lunch' }], meal_foods: [], foods: [] },
    summary: {
      name: 'Lunch',
      nutritionBasis: 'per_recipe',
      totals: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
      hasImage: false,
      ingredients: [],
    },
  };
}

function baseContext(overrides: Partial<Parameters<typeof resolveShareImportPanel>[0]> = {}) {
  return {
    envelope: mealEnvelope(),
    formatInteger: (value: number) => String(value),
    onSave: jest.fn(),
    onEditShare: jest.fn(),
    onEditMealShare: jest.fn(),
    t,
    ...overrides,
  } as Parameters<typeof resolveShareImportPanel>[0];
}

describe('resolveShareImportPanel for a meal share', () => {
  it('previews the meal as an editable review when no result exists', () => {
    const onEditMealShare = jest.fn();
    const content = resolveShareImportPanel(baseContext({ onEditMealShare }));
    const preview = content.preview as React.ReactElement<{
      envelope: MealShareEnvelope;
      onEdit: unknown;
      readOnly: boolean;
    }>;

    expect(preview.type).toBe(MealShareReview);
    expect(preview.props.envelope.kind).toBe('meal');
    expect(preview.props.onEdit).toBe(onEditMealShare);
    expect(preview.props.readOnly).toBe(false);
    expect(content.savingMessage).toBe('opticalTransfer.share.saving');
    expect(content.saved).toBeUndefined();
  });

  it('is read only when a result exists', () => {
    const content = resolveShareImportPanel(
      baseContext({
        result: { ok: true, kind: 'meal', id: 'x' } as never,
      })
    );
    const preview = content.preview as React.ReactElement<{ readOnly: boolean }>;

    expect(preview.props.readOnly).toBe(true);
    const saved = content.saved as React.ReactElement<{
      envelope: MealShareEnvelope;
      sentence: unknown;
    }>;

    expect(saved.type).toBe(ShareSavedView);
    expect(saved.props.envelope.kind).toBe('meal');
    expect(saved.props.sentence).toEqual({ text: 'saved' });
  });

  it('is read only when no meal edit handler is supplied', () => {
    const content = resolveShareImportPanel(baseContext({ onEditMealShare: undefined }));
    const preview = content.preview as React.ReactElement<{ onEdit: unknown; readOnly: boolean }>;

    expect(preview.props.readOnly).toBe(true);
    expect(typeof preview.props.onEdit).toBe('function');
  });

  it('saves the meal with its envelope and the local food ids', () => {
    const onSave = jest.fn();
    const content = resolveShareImportPanel(
      baseContext({ onSave, localFoodIds: ['food-a', 'food-b'] })
    );

    render(<>{content.actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.saveToMyMeals' }));

    expect(onSave).toHaveBeenCalledWith({
      envelope: expect.objectContaining({ kind: 'meal' }),
      localFoodIds: ['food-a', 'food-b'],
    });
  });

  it('still saves a food share with only its envelope', () => {
    const onSave = jest.fn();
    const envelope = {
      _musclogShare: 1,
      kind: 'food',
      kindVersion: 1,
      createdAtMs: 1,
      rootTable: 'foods',
      rootId: 'food-1',
      records: {},
      summary: {
        name: 'Oats',
        nutritionBasis: 'per_100g',
        nutrients: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
        hasImage: false,
        portions: [],
      },
    } as unknown as MealShareEnvelope;
    const content = resolveShareImportPanel(
      baseContext({ envelope: envelope as never, onSave, localFoodIds: ['ignored'] })
    );

    render(<>{content.actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.saveToMyFoods' }));

    expect(onSave).toHaveBeenCalledWith({ envelope });
  });
});

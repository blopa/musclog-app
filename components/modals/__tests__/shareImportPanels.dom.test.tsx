import { fireEvent, render, screen } from '@testing-library/react';

import { FoodShareReview } from '@/components/optical/FoodShareReview';
import { MealShareReview } from '@/components/optical/MealShareReview';
import { NutritionDayShareReview } from '@/components/optical/NutritionDayShareReview';
import { ShareSavedView } from '@/components/optical/ShareSavedView';
import { WorkoutShareReview } from '@/components/planReview/WorkoutShareReview';
import { resolveShareImportPanel } from '@/components/modals/shareImportPanels';
import type {
  FoodShareEnvelope,
  MealShareEnvelope,
  NutritionDayShareEnvelope,
  WorkoutShareEnvelope,
} from '@/utils/share/shareEnvelope';

jest.mock('@/components/optical/MealShareReview', () => ({
  MealShareReview: () => null,
}));
jest.mock('@/components/optical/FoodShareReview', () => ({
  FoodShareReview: () => null,
}));
jest.mock('@/components/optical/NutritionDayShareReview', () => ({
  NutritionDayShareReview: () => null,
}));
jest.mock('@/components/planReview/WorkoutShareReview', () => ({
  WorkoutShareReview: () => null,
}));
jest.mock('platework/src/components/Button', () => ({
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

  it('saves a food share with its envelope and the local food ids', () => {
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

    expect(onSave).toHaveBeenCalledWith({ envelope, localFoodIds: ['ignored'] });
  });
});

function foodEnvelope(): FoodShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'food',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'foods',
    rootId: 'food-1',
    records: { foods: [{ id: 'food-1', name: 'Oats' }] },
    summary: {
      name: 'Oats',
      nutritionBasis: 'per_100g',
      nutrients: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
      hasImage: false,
      portions: [],
    },
  };
}

function dayEnvelope(): NutritionDayShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'nutritionDay',
    kindVersion: 1,
    createdAtMs: 1,
    records: { nutrition_logs: [{ id: 'log-1', food_id: 'food-1' }] },
    summary: {
      dayKey: '2026-12-20',
      totals: { calories: 380, protein: 13, carbs: 67, fat: 7, fiber: 10 },
      entries: [],
    },
  };
}

describe('resolveShareImportPanel for a food share', () => {
  it('labels the button as keeping the own food when it is the share root', () => {
    const onSave = jest.fn();
    const envelope = foodEnvelope();
    const content = resolveShareImportPanel(
      baseContext({ envelope, onSave, localFoodIds: ['food-1'] })
    );

    expect(content.preview).toBeDefined();
    const preview = content.preview as React.ReactElement<{ envelope: FoodShareEnvelope }>;
    expect(preview.type).toBe(FoodShareReview);
    expect(preview.props.envelope).toBe(envelope);

    render(<>{content.actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.keepOwnFood' }));

    expect(onSave).toHaveBeenCalledWith({ envelope, localFoodIds: ['food-1'] });
  });

  it('labels the button as saving to my foods when the root is not a local food', () => {
    const onSave = jest.fn();
    const envelope = foodEnvelope();
    const content = resolveShareImportPanel(
      baseContext({ envelope, onSave, localFoodIds: ['other-food'] })
    );

    render(<>{content.actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.saveToMyFoods' }));

    expect(onSave).toHaveBeenCalledWith({ envelope, localFoodIds: ['other-food'] });
  });
});

describe('resolveShareImportPanel for a nutrition day share', () => {
  it('carries the local food ids on both the add and the replace requests', () => {
    const onSave = jest.fn();
    const onRequestReplaceDay = jest.fn();
    const envelope = dayEnvelope();
    const content = resolveShareImportPanel(
      baseContext({
        envelope,
        onSave,
        onRequestReplaceDay,
        onEditDayShare: jest.fn(),
        localFoodIds: ['food-1'],
      })
    );
    const preview = content.preview as React.ReactElement<{ envelope: NutritionDayShareEnvelope }>;

    expect(preview.type).toBe(NutritionDayShareReview);
    expect(preview.props.envelope).toBe(envelope);

    render(<>{content.actions}</>);
    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.dayAdd' }));
    expect(onSave).toHaveBeenCalledWith({ dayMode: 'add', envelope, localFoodIds: ['food-1'] });

    fireEvent.click(screen.getByRole('button', { name: 'opticalTransfer.share.dayReplace' }));
    expect(onRequestReplaceDay).toHaveBeenCalledWith({
      dayMode: 'replace',
      envelope,
      localFoodIds: ['food-1'],
    });
  });
});

function workoutEnvelope(): WorkoutShareEnvelope {
  return {
    _musclogShare: 1,
    kind: 'workout',
    kindVersion: 1,
    createdAtMs: 1,
    rootTable: 'workout_templates',
    rootId: 'wt-1',
    records: { workout_templates: [{ id: 'wt-1', name: 'Push' }] },
    summary: { name: 'Push', workouts: [{ name: 'Push', exerciseCount: 1 }] },
  };
}

describe('resolveShareImportPanel unified onEdit', () => {
  it('wraps unified onEdit into discriminated ShareEnvelopeChange payloads for every share kind', () => {
    const onEdit = jest.fn();

    const mealPreview = resolveShareImportPanel({
      envelope: mealEnvelope(),
      formatInteger: String,
      onSave: jest.fn(),
      onEdit,
      t,
    }).preview as React.ReactElement<{ onEdit: (c: unknown) => void; readOnly: boolean }>;
    expect(mealPreview.props.readOnly).toBe(false);
    mealPreview.props.onEdit({ type: 'rename', name: 'Dinner' });
    expect(onEdit).toHaveBeenLastCalledWith({
      kind: 'meal',
      change: { type: 'rename', name: 'Dinner' },
    });

    const foodPreview = resolveShareImportPanel({
      envelope: foodEnvelope(),
      formatInteger: String,
      onSave: jest.fn(),
      onEdit,
      t,
    }).preview as React.ReactElement<{ onEdit: (c: unknown) => void; readOnly: boolean }>;
    expect(foodPreview.props.readOnly).toBe(false);
    foodPreview.props.onEdit({ type: 'useShared' });
    expect(onEdit).toHaveBeenLastCalledWith({
      kind: 'food',
      change: { type: 'useShared' },
    });

    const dayPreview = resolveShareImportPanel({
      envelope: dayEnvelope(),
      formatInteger: String,
      onSave: jest.fn(),
      onEdit,
      t,
    }).preview as React.ReactElement<{ onEdit: (c: unknown) => void; readOnly: boolean }>;
    expect(dayPreview.props.readOnly).toBe(false);
    dayPreview.props.onEdit({ type: 'remove', rowId: 'log-1' });
    expect(onEdit).toHaveBeenLastCalledWith({
      kind: 'nutritionDay',
      change: { type: 'remove', rowId: 'log-1' },
    });

    const workoutPreview = resolveShareImportPanel({
      envelope: workoutEnvelope(),
      formatInteger: String,
      onSave: jest.fn(),
      onEdit,
      t,
    }).preview as React.ReactElement<{ onEdit: (c: unknown) => void; readOnly: boolean }>;
    expect(workoutPreview.type).toBe(WorkoutShareReview);
    expect(workoutPreview.props.readOnly).toBe(false);
    const reviewEdit = jest.fn();
    workoutPreview.props.onEdit(reviewEdit);
    expect(onEdit).toHaveBeenLastCalledWith({
      kind: 'workout',
      change: reviewEdit,
    });
  });
});

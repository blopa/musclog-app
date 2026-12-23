import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

import { MealPlanReviewModal } from '@/components/modals/MealPlanReviewModal';

const mockSettings = { intuitiveEatingMode: false };

jest.mock('lucide-react-native', () => ({ ChevronDown: () => null, ChevronUp: () => null }));
jest.mock('react-i18next', () => {
  const t = (key: string, options?: { first?: string; second?: string }) =>
    options?.first ? `${options.first} · ${options.second}` : key;

  return { useTranslation: () => ({ t }) };
});
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({ formatEnergyWithUnit: (kcal: number) => `${kcal} kcal` }),
}));
jest.mock('@/hooks/useMealReviewFoods', () => ({
  useMealReviewFoods: ({
    ingredients,
    edit,
    onEdit,
  }: {
    ingredients: { grams: number }[];
    edit: { ingredients?: { grams: number }[] };
    onEdit: (patch: unknown) => void;
  }) => {
    const foods = edit.ingredients ?? ingredients;

    return {
      items: foods.map((food) => ({ food, name: 'row', source: null })),
      startEdit: () =>
        onEdit({ ingredients: foods.map((food) => ({ ...food, kcal: 999 })), changedRows: [0] }),
      details: undefined,
    };
  },
}));
const mockRememberBatch = jest.fn();
jest.mock('@/services/reviewPicks', () => ({
  rememberReviewPicksBatch: (...args: unknown[]) => mockRememberBatch(...args),
}));
const mockHandleError = jest.fn();
jest.mock('@/utils/handleError', () => ({
  handleError: (...args: unknown[]) => mockHandleError(...args),
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => <i>ai-notice</i> }));
jest.mock('@/components/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
jest.mock('@/components/modals/MealReviewFoodList', () => ({
  useReviewItems: () => (_foods: unknown, onEdit: (index: number) => void) => [
    { onChange: () => onEdit(0) },
  ],
}));
jest.mock('@/components/nutrition/IngredientReviewList', () => ({
  useIngredientDivider: () => ({}),
  IngredientReviewList: ({ items }: { items: { onChange: () => void }[] }) => (
    <button onClick={items[0].onChange}>edit-row</button>
  ),
}));
jest.mock('@/components/modals/DraftIngredientDetailsModal', () => ({
  DraftIngredientDetailsModal: () => null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
}));
jest.mock('@/components/theme/FormFooter', () => ({
  FormFooter: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children: ReactNode;
    footer: ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>close</button>
      {children}
      {footer}
    </div>
  ),
}));

const oats = { name: 'Oats', grams: 80, kcal: 300, protein: 10, carbs: 48, fat: 6 };
const draft = {
  description: '',
  meals: [
    { name: 'Porridge (Day 1)', description: '', ingredients: [oats] },
    { name: 'Rice bowl (Day 1)', description: '', ingredients: [oats] },
  ],
};

const renderReview = (onSave = jest.fn(async () => undefined)) => {
  const onClose = jest.fn();
  render(<MealPlanReviewModal draft={draft} onClose={onClose} onSave={onSave} />);

  return { onClose, onSave };
};

describe('MealPlanReviewModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows every meal with its energy and saves nothing until asked', () => {
    const { onSave, onClose } = renderReview();

    expect(screen.getByText('Porridge (Day 1)')).toBeTruthy();
    expect(screen.getByText('Rice bowl (Day 1)')).toBeTruthy();
    expect(screen.getAllByText(/300 kcal/)).toHaveLength(2);

    fireEvent.click(screen.getByText('close'));
    expect(onClose).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('opens a meal inside its own card', () => {
    renderReview();
    expect(screen.queryByText('edit-row')).toBeNull();

    fireEvent.click(screen.getByText('Porridge (Day 1)'));

    expect(screen.getByText('edit-row').closest('section')).toBe(
      screen.getByText('Porridge (Day 1)').closest('section')
    );
  });

  it('saves the edited meal, remembers the pick and closes', async () => {
    const { onSave, onClose } = renderReview();

    fireEvent.click(screen.getByText('Porridge (Day 1)'));
    fireEvent.click(screen.getByText('edit-row'));
    fireEvent.click(screen.getByText('workouts.aiGeneration.saveButton'));

    const edited = [{ ...oats, kcal: 999 }];
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSave).toHaveBeenCalledWith({
      ...draft,
      meals: [{ ...draft.meals[0], ingredients: edited }, draft.meals[1]],
    });
    expect(mockRememberBatch).toHaveBeenCalledTimes(1);
    expect(mockRememberBatch).toHaveBeenCalledWith([
      { foods: edited, changedRows: [0] },
      { foods: draft.meals[1].ingredients, changedRows: undefined },
    ]);
  });

  it('asks before throwing away an edit', () => {
    const { onClose } = renderReview();

    fireEvent.click(screen.getByText('Porridge (Day 1)'));
    fireEvent.click(screen.getByText('edit-row'));
    fireEvent.click(screen.getByText('close'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onClose).toHaveBeenCalled();
  });

  it('stays open when saving fails', async () => {
    const { onClose } = renderReview(jest.fn(async () => Promise.reject(new Error('full'))));

    fireEvent.click(screen.getByText('workouts.aiGeneration.saveButton'));

    await waitFor(() => expect(mockHandleError).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(mockRememberBatch).not.toHaveBeenCalled();
  });

  it('shows no energy in intuitive eating', () => {
    mockSettings.intuitiveEatingMode = true;
    renderReview();

    expect(screen.queryByText(/kcal/)).toBeNull();
  });
});

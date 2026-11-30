import { render, screen, waitFor } from '@testing-library/react';

import { LogMealModal } from '@/components/modals/LogMealModal';
import { FoodService } from '@/database/services/FoodService';

const mockGetFoodById = jest.fn();
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getFoodById: (...args: unknown[]) => mockGetFoodById(...args) },
}));
jest.mock('@/lang/lang', () => ({ __esModule: true, default: { t: (key: string) => key } }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ intuitiveEatingMode: false }),
}));
jest.mock('@/utils/flushLoadingPaint', () => ({ flushLoadingPaint: jest.fn() }));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: () => null }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    ingredients,
  }: {
    food: { name: string; category: string };
    ingredients?: unknown[];
  }) => (
    <div>
      <span>{food.name}</span>
      <span>{food.category}</span>
      <span>{ingredients ? ingredients.length : 'none'}</span>
    </div>
  ),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
    footer,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
    footer: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/ServingSizeSelector', () => ({
  ServingSizeSelector: () => null,
}));
jest.mock('@/components/FilterTabs', () => ({
  FilterTabs: () => null,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: () => null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({
  DatePickerModal: () => null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({
  TimePickerInput: () => null,
}));
jest.mock('@/components/modals/TimePickerModal', () => ({
  TimePickerModal: () => null,
}));

const meal = {
  name: 'Breakfast',
  type: 'Custom meal',
  calories: 120,
  protein: 3,
  carbs: 26,
  fat: 0,
  grams: 92,
};

function renderModal(ingredients: Parameters<typeof LogMealModal>[0]['ingredients']) {
  return render(
    <LogMealModal
      visible
      onClose={jest.fn()}
      onLogMeal={jest.fn()}
      meal={meal}
      ingredients={ingredients}
    />
  );
}

describe('LogMealModal', () => {
  beforeEach(() => {
    mockGetFoodById.mockReset();
  });

  it('shows the stored food name for a single ingredient with a foodId', async () => {
    mockGetFoodById.mockResolvedValue({ name: 'Arborio Rice' });

    renderModal([
      { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92, foodId: 'f1' },
    ]);

    expect(await screen.findByText('Arborio Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.fromDatabase')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(screen.getAllByText('food.estimateReview.logFood')).toHaveLength(2);
    expect(mockGetFoodById).toHaveBeenCalledWith('f1');
  });

  it('shows the ingredient name for a single new food without a foodId', async () => {
    renderModal([{ name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 }]);

    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.newFood')).toBeTruthy();
    expect(screen.getByText('none')).toBeTruthy();
    expect(mockGetFoodById).not.toHaveBeenCalled();
  });

  it('keeps the ingredient name when the stored food is missing', async () => {
    mockGetFoodById.mockResolvedValue(null);

    renderModal([
      { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92, foodId: 'f1' },
    ]);

    await waitFor(() => expect(mockGetFoodById).toHaveBeenCalledWith('f1'));
    expect(screen.getByText('Rice')).toBeTruthy();
    expect(screen.getByText('food.estimateReview.fromDatabase')).toBeTruthy();
  });

  it('shows the meal and its ingredient count for several ingredients', () => {
    renderModal([
      { name: 'Rice', kcal: 120, protein: 3, carbs: 26, fat: 0, grams: 92 },
      { name: 'Milk', kcal: 60, protein: 3, carbs: 5, fat: 3, grams: 100 },
    ]);

    expect(screen.getByText('Breakfast')).toBeTruthy();
    expect(screen.getByText('Custom meal')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getAllByText('meals.logMeal')).toHaveLength(2);
    expect(mockGetFoodById).not.toHaveBeenCalled();
  });
});

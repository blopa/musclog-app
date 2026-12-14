import { act, fireEvent, render, screen, within } from '@testing-library/react';

import DynamicMealCreatorModal from '@/components/modals/DynamicMealCreatorModal';
import { MealService } from '@/database/services/MealService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US', exists: () => false } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false, energyUnit: 'kcal' }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    formatEnergy: (val: number) => String(Math.round(val)),
    unitLabel: 'kcal',
  }),
}));
jest.mock('@/hooks/useFoodMass', () => ({
  useFoodMass: () => ({ formatMass: (val: number) => `${val} g` }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatRoundedDecimal: (val: number) => String(val),
    formatInteger: (val: number) => String(Math.round(val)),
  }),
}));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: jest.fn() }),
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { createMealFromFoods: jest.fn() },
}));
jest.mock('@/database/services/syncMealPortionFromForm', () => ({
  syncMealPortionFromForm: jest.fn(),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/MealNutritionHighlightCard', () => ({
  MealNutritionHighlightCard: () => null,
}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    children,
    footer,
    onClose,
  }: {
    visible: boolean;
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <button onClick={onClose}>modal-close</button>
        <div data-testid="modal-body">{children}</div>
        <div data-testid="modal-footer">{footer}</div>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/AddFoodItemToMealModal', () => ({
  AddFoodItemToMealModal: ({
    visible,
    onAddFoods,
  }: {
    visible: boolean;
    onAddFoods: (foods: { food: object; amount: number }[]) => void;
  }) =>
    visible ? (
      <div data-testid="add-food-item-modal">
        <button
          onClick={() =>
            onAddFoods([
              {
                food: {
                  id: 'rice',
                  name: 'Rice',
                  resolvedNutritionBasis: 'per_100g',
                  calories: 130,
                  protein: 3,
                  carbs: 28,
                  fat: 0,
                },
                amount: 100,
              },
            ])
          }
        >
          add-rice
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({ visible, title }: { visible: boolean; title: string }) =>
    visible ? <div>{title}</div> : null,
}));

describe('DynamicMealCreatorModal builder footer', () => {
  it('renders both Add Food and Finish & save inside the modal footer and opens AddFoodItemToMealModal on tap', () => {
    render(<DynamicMealCreatorModal visible onClose={jest.fn()} onSaved={jest.fn()} />);

    const footer = screen.getByTestId('modal-footer');
    const body = screen.getByTestId('modal-body');

    expect(within(footer).getByText('meals.dynamicCreator.addFood')).toBeTruthy();
    expect(within(footer).getByText('meals.dynamicCreator.finishAndSave')).toBeTruthy();
    expect(within(body).queryByText('meals.dynamicCreator.addFood')).toBeNull();
    expect(screen.queryByTestId('add-food-item-modal')).toBeNull();

    fireEvent.click(within(footer).getByText('meals.dynamicCreator.addFood'));

    expect(screen.getByTestId('add-food-item-modal')).toBeTruthy();
  });

  it('asks before discarding added ingredients when the builder closes', () => {
    const onClose = jest.fn();
    render(<DynamicMealCreatorModal visible onClose={onClose} onSaved={jest.fn()} />);

    fireEvent.click(screen.getByText('meals.dynamicCreator.addFood'));
    fireEvent.click(screen.getByText('add-rice'));
    fireEvent.click(screen.getByText('modal-close'));

    expect(screen.getByText('common.discardChanges.title')).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes an empty builder without asking', () => {
    const onClose = jest.fn();
    render(<DynamicMealCreatorModal visible onClose={onClose} onSaved={jest.fn()} />);

    fireEvent.click(screen.getByText('modal-close'));

    expect(screen.queryByText('common.discardChanges.title')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('DynamicMealCreatorModal favourite choice', () => {
  const FAVORITE_LABEL = 'food.meals.manageMealData.addToFavorites';

  const saveBuiltMeal = async (favorite: boolean) => {
    const onSaved = jest.fn();
    render(<DynamicMealCreatorModal visible onClose={jest.fn()} onSaved={onSaved} />);

    fireEvent.click(screen.getByText('meals.dynamicCreator.addFood'));
    fireEvent.click(screen.getByText('add-rice'));
    fireEvent.click(screen.getByText('meals.dynamicCreator.finishAndSave'));

    fireEvent.change(screen.getByLabelText('meals.dynamicCreator.mealNameLabel'), {
      target: { value: 'Rice bowl' },
    });
    if (favorite) {
      fireEvent.click(screen.getByRole('switch', { name: FAVORITE_LABEL }));
    }

    await act(async () => {
      fireEvent.click(screen.getByText('meals.dynamicCreator.saveButton'));
    });

    return { onSaved };
  };

  beforeEach(() => {
    jest.mocked(MealService.createMealFromFoods).mockReset();
    jest.mocked(MealService.createMealFromFoods).mockResolvedValue({
      id: 'meal-new',
    } as unknown as Awaited<ReturnType<typeof MealService.createMealFromFoods>>);
  });

  it('saves the meal as a favourite when the switch is turned on', async () => {
    const { onSaved } = await saveBuiltMeal(true);

    expect(MealService.createMealFromFoods).toHaveBeenCalledWith(
      'Rice bowl',
      [{ foodId: 'rice', amount: 100 }],
      undefined,
      false,
      expect.anything(),
      expect.objectContaining({ isFavorite: true })
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('saves the meal as not a favourite when the switch is left off', async () => {
    await saveBuiltMeal(false);

    expect(MealService.createMealFromFoods).toHaveBeenCalledWith(
      'Rice bowl',
      expect.any(Array),
      undefined,
      false,
      expect.anything(),
      expect.objectContaining({ isFavorite: false })
    );
  });
});

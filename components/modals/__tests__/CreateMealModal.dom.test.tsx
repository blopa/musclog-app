import { act, fireEvent, render, screen } from '@testing-library/react';

import { CreateMealModal } from '@/components/modals/CreateMealModal';
import type Food from '@/database/models/Food';
import { MealService } from '@/database/services/MealService';
import { NutritionService } from '@/database/services/NutritionService';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', intuitiveEatingMode: false, energyUnit: 'kcal' }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
const mockShowSnackbar = jest.fn();
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ mockShowSnackbar }),
}));
jest.mock('@/database/services/MealService', () => ({
  MealService: { saveMeal: jest.fn() },
  RecipeNestingError: class RecipeNestingError extends Error {},
}));
jest.mock('@/database/services/NutritionService', () => ({
  NutritionService: { logFoods: jest.fn() },
}));
jest.mock('@/database/services/syncMealPortionFromForm', () => ({
  syncMealPortionFromForm: jest.fn(),
}));
jest.mock('@/utils/file', () => ({ deleteMealImage: jest.fn(), saveMealImage: jest.fn() }));
jest.mock('@/utils/galleryImagePicker', () => ({ pickAndCropImageFromGallery: jest.fn() }));
jest.mock('@/utils/dateFnsLocale', () => ({ getDateFnsLocale: () => undefined }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/feedbackHaptics', () => ({ confirmHaptic: jest.fn() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    footer,
    onClose,
  }: {
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) => (
    <div>
      <button onClick={onClose}>screen-close</button>
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({
    visible,
    onClose,
    onConfirm,
  }: {
    visible: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) =>
    visible ? (
      <div>
        <p>common.discardChanges.title</p>
        <button onClick={onConfirm}>common.discardChanges.discard</button>
        <button onClick={onClose}>common.discardChanges.keepEditing</button>
      </div>
    ) : null,
}));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: () => null,
}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('@/components/OptionsSelector', () => ({ OptionsSelector: () => null }));
jest.mock('@/components/ServingSizeSelector', () => ({ ServingSizeSelector: () => null }));
jest.mock('@/components/BottomPopUpMenu', () => ({ BottomPopUpMenu: () => null }));
jest.mock('@/components/modals/AddFoodItemToMealModal', () => ({
  AddFoodItemToMealModal: () => null,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('@/components/modals/ConfirmationModal', () => ({ ConfirmationModal: () => null }));
jest.mock('@/components/modals/IngredientAmountSheet', () => ({
  IngredientAmountSheet: () => null,
}));
jest.mock('react-native-keyboard-controller', () => ({
  KeyboardAwareScrollView: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));

const saveMeal = MealService.saveMeal as jest.Mock;
const logFoods = NutritionService.logFoods as jest.Mock;
const mealNameLabel = 'food.createMeal.mealName';
const mealNameRequired = 'food.createMeal.mealNameRequired';
const ingredientsRequired = 'food.createMeal.ingredientsRequired';
const quickTrackNameLabel = 'food.quickTrackMeal.mealName';
const quickTrackNameRequired = 'food.quickTrackMeal.mealNameRequired';

const oatsFood = {
  id: 'food-oats',
  name: 'Oats',
  resolvedNutritionBasis: 'per_gram',
  getNutrientsForAmount: () => ({ calories: 100, protein: 4, carbs: 20, fat: 2, fiber: 3 }),
  getBaseGramWeight: async () => 100,
} as unknown as Food;

describe('CreateMealModal validation', () => {
  beforeEach(() => {
    saveMeal.mockReset();
    logFoods.mockReset();
    mockShowSnackbar.mockReset();
  });

  it('shows the name and ingredients errors together and saves nothing', async () => {
    render(<CreateMealModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });

    expect(screen.getByText(mealNameRequired)).toBeTruthy();
    expect(screen.getByText(ingredientsRequired)).toBeTruthy();
    expect(saveMeal).not.toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it('clears the name error when the user types a name and keeps the ingredients error', async () => {
    render(<CreateMealModal visible onClose={jest.fn()} />);

    await act(async () => {
      fireEvent.click(screen.getByText('food.createMeal.saveMeal'));
    });
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });

    expect(screen.queryByText(mealNameRequired)).toBeNull();
    expect(screen.getByText(ingredientsRequired)).toBeTruthy();
  });

  it('shows the quick-track name error with an ingredient when saving to My meals with no name', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('switch'));
    });
    expect(screen.queryByText(quickTrackNameRequired)).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });

    expect(screen.getByText(quickTrackNameRequired)).toBeTruthy();
    expect(saveMeal).not.toHaveBeenCalled();
    expect(logFoods).not.toHaveBeenCalled();
  });

  it('clears the quick-track name error when save to My meals is turned off', async () => {
    render(
      <CreateMealModal
        visible
        mode="quickTrack"
        logDate={new Date(2026, 11, 7)}
        onClose={jest.fn()}
        initialFoods={[{ food: oatsFood, amount: 50 }]}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('switch'));
    });
    await act(async () => {
      fireEvent.click(screen.getByText('food.quickTrackMeal.trackMeal'));
    });
    expect(screen.getByText(quickTrackNameRequired)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('switch'));
    });

    expect(screen.queryByText(quickTrackNameRequired)).toBeNull();
    expect(screen.queryByLabelText(quickTrackNameLabel)).toBeNull();
  });
});

const DISCARD_TITLE = 'common.discardChanges.title';

describe('CreateMealModal discard guard', () => {
  beforeEach(() => {
    saveMeal.mockReset();
    logFoods.mockReset();
  });

  it('closes at once when nothing was typed', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} />);

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });

  it('asks before closing after the name was typed', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText(DISCARD_TITLE)).toBeTruthy();
  });

  it('closes when the discard is confirmed', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });
    fireEvent.click(screen.getByText('screen-close'));

    fireEvent.click(screen.getByText('common.discardChanges.discard'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open when the person keeps editing', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} />);
    fireEvent.change(screen.getByLabelText(mealNameLabel), { target: { value: 'Porridge' } });
    fireEvent.click(screen.getByText('screen-close'));

    fireEvent.click(screen.getByText('common.discardChanges.keepEditing'));

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
    expect(screen.getByLabelText(mealNameLabel)).toBeTruthy();
  });

  it('fills in the name carried over from a search and does not count it as a change', () => {
    const onClose = jest.fn();
    render(<CreateMealModal visible onClose={onClose} initialName="Porridge" />);

    expect((screen.getByLabelText(mealNameLabel) as HTMLInputElement).value).toBe('Porridge');

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });

  it('does not treat pre-filled ingredients as a change', async () => {
    const onClose = jest.fn();
    render(
      <CreateMealModal visible onClose={onClose} initialFoods={[{ food: oatsFood, amount: 50 }]} />
    );
    await act(async () => {});

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(DISCARD_TITLE)).toBeNull();
  });
});

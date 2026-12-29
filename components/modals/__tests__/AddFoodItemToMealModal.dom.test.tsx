import { act, fireEvent, render, screen, within } from '@testing-library/react';

import { AddFoodItemToMealModal } from '@/components/modals/AddFoodItemToMealModal';
import { FoodService } from '@/database/services/FoodService';
import { savePickedFood } from '@/services/pickedFoodIngredient';
import { handleError } from '@/utils/handleError';

const mockShowSnackbar = jest.fn();
let mockFoods: object[] = [];

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/context/SnackbarContext', () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));
jest.mock('@/hooks/useFoods', () => ({
  useFoods: () => ({
    foods: mockFoods,
    isLoading: false,
    isLoadingMore: false,
    hasMore: false,
    loadMore: jest.fn(),
  }),
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: { getFoodByBarcode: jest.fn(async () => null) },
}));
jest.mock('@/database/services/MealService', () => ({ MealService: {} }));
jest.mock('@/database/services/mealResolution', () => ({ resolveMeals: jest.fn() }));
jest.mock('@/services/pickedFoodIngredient', () => ({ savePickedFood: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({ value, onChangeText }: { value: string; onChangeText: (v: string) => void }) => (
    <input aria-label="search" value={value} onChange={(e) => onChangeText(e.target.value)} />
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({ SegmentedControl: () => null }));
jest.mock('@/components/nutrition/mealPicker/FoodResultCard', () => ({
  FoodResultCard: ({
    food,
    isSelected,
    value,
    onToggle,
  }: {
    food: { id: string; name: string };
    isSelected: boolean;
    value: { amount: number };
    onToggle: () => void;
  }) => (
    <button data-testid={`food-${food.id}`} aria-pressed={isSelected} onClick={onToggle}>
      {food.name} {value.amount}
    </button>
  ),
}));
jest.mock('@/components/nutrition/mealPicker/RecipeResultCard', () => ({
  RecipeResultCard: () => null,
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    children,
    fixedContent,
    footer,
  }: {
    children?: React.ReactNode;
    fixedContent?: React.ReactNode;
    footer?: React.ReactNode;
  }) => (
    <div>
      {fixedContent}
      {children}
      {footer}
    </div>
  ),
}));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: (_visible: boolean, onScanned: (code: string) => void) => ({
    openScanner: undefined,
    scanner: <button onClick={() => onScanned('123')}>scan</button>,
  }),
}));
jest.mock('@/components/modals/ScannedFoodDetailsModal', () => ({
  ScannedFoodDetailsModal: ({
    visible,
    onClose,
    onAddFood,
    onSearchAgain,
    onCreateCustom,
  }: {
    visible: boolean;
    onClose: () => void;
    onAddFood?: (food: {
      food: object;
      amount: number;
      enteredUnit?: string;
      enteredAmount?: number;
      gramsPerMl?: number;
    }) => void;
    onSearchAgain: () => void;
    onCreateCustom: () => void;
  }) =>
    visible ? (
      <div>
        <button
          onClick={() => {
            onAddFood?.({
              food: { id: 'scanned-1', name: 'Oat Milk', resolvedNutritionBasis: 'per_100g' },
              amount: 240,
              enteredUnit: 'cup',
              enteredAmount: 1,
              gramsPerMl: 1.03,
            });
            onClose();
          }}
        >
          add-scanned-volume
        </button>
        <button
          onClick={() => {
            onSearchAgain();
            onClose();
          }}
        >
          not-found-search
        </button>
        <button
          onClick={() => {
            onCreateCustom();
            onClose();
          }}
        >
          not-found-create
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/modals/FoodSearchModal', () => ({
  FoodSearchModal: ({
    initialQuery,
    onFoodPicked,
  }: {
    initialQuery: string;
    onFoodPicked: (food: object) => void;
  }) => (
    <div>
      <span>query:{initialQuery}</span>
      <button onClick={() => onFoodPicked({ id: 'off-1' })}>pick-online</button>
    </div>
  ),
}));
jest.mock('@/components/modals/CreateCustomFoodModal', () => ({
  __esModule: true,
  default: ({
    initialBarcode,
    onFoodCreated,
    onClose,
  }: {
    initialBarcode: string;
    onFoodCreated: (food: object) => void;
    onClose: () => void;
  }) => (
    <div>
      <span>barcode:{initialBarcode}</span>
      <button
        onClick={() => {
          onFoodCreated({ id: 'new', name: 'Homemade', resolvedNutritionBasis: 'per_100g' });
          onClose();
        }}
      >
        save-custom
      </button>
    </div>
  ),
}));

const rice = { id: 'rice', name: 'Rice', resolvedNutritionBasis: 'per_100g' };
const oats = { id: 'oats', name: 'Oats', resolvedNutritionBasis: 'per_100g' };
const bar = { id: 'bar', name: 'Bar', resolvedNutritionBasis: 'per_serving' };

const renderModal = () => {
  const onAddFoods = jest.fn();
  render(<AddFoodItemToMealModal visible onClose={jest.fn()} onAddFoods={onAddFoods} />);
  return onAddFoods;
};

const search = (text: string) =>
  fireEvent.change(screen.getByLabelText('search'), { target: { value: text } });

const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByText(name));
  });
};

const add = () => fireEvent.click(screen.getByText('food.addFoodItemToMeal.addSelectedFoods'));

describe('AddFoodItemToMealModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFoods = [rice];
  });

  it('adds every selected food, also the ones the current search no longer shows', () => {
    const onAddFoods = renderModal();
    fireEvent.click(screen.getByTestId('food-rice'));
    mockFoods = [oats];
    search('oat');
    fireEvent.click(screen.getByTestId('food-oats'));

    expect(screen.getByText('food.addFoodItemToMeal.selected')).toBeTruthy();
    expect(screen.getByTestId('food-rice').getAttribute('aria-pressed')).toBe('true');

    add();

    expect(onAddFoods).toHaveBeenCalledWith([
      { food: rice, amount: 100 },
      { food: oats, amount: 100 },
    ]);
  });

  it('lets a food outside the results be unselected', () => {
    const onAddFoods = renderModal();
    fireEvent.click(screen.getByTestId('food-rice'));
    mockFoods = [oats];
    search('oat');
    fireEvent.click(screen.getByTestId('food-rice'));

    expect(screen.queryByTestId('food-rice')).toBeNull();
    add();
    expect(onAddFoods).toHaveBeenCalledWith([]);
  });

  it('saves a food picked online and selects it with its starting amount', async () => {
    jest.mocked(savePickedFood).mockResolvedValue(bar as never);
    const onAddFoods = renderModal();
    search('protein bar');
    fireEvent.click(screen.getByText('food.addFoodItemToMeal.searchOnline'));

    expect(screen.getByText('query:protein bar')).toBeTruthy();
    await press('pick-online');

    expect(savePickedFood).toHaveBeenCalledWith({ id: 'off-1' });
    expect(screen.queryByText('pick-online')).toBeNull();
    expect(onAddFoods).not.toHaveBeenCalled();
    expect(within(screen.getByTestId('food-bar')).getByText(/Bar 1/)).toBeTruthy();

    add();
    expect(onAddFoods).toHaveBeenCalledWith([{ food: bar, amount: 1 }]);
  });

  it('refuses a food with no nutrition values and keeps the search open', async () => {
    jest.mocked(savePickedFood).mockResolvedValue('noNutrition');
    renderModal();
    fireEvent.click(screen.getByText('food.addFoodItemToMeal.searchOnline'));
    await press('pick-online');

    expect(mockShowSnackbar).toHaveBeenCalledWith('error', 'food.estimateReview.noNutrition');
    expect(screen.getByText('pick-online')).toBeTruthy();
    expect(screen.queryByText('food.addFoodItemToMeal.selected')).toBeNull();
  });

  it('selects a food already on the phone when its barcode is scanned', async () => {
    jest.mocked(FoodService.getFoodByBarcode).mockResolvedValueOnce(bar as never);
    const onAddFoods = renderModal();
    await press('scan');

    expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('123');
    expect(screen.queryByText('not-found-search')).toBeNull();
    add();
    expect(onAddFoods).toHaveBeenCalledWith([{ food: bar, amount: 1 }]);
  });

  it('searches from a barcode that was not found', async () => {
    renderModal();
    await press('scan');
    await press('not-found-search');

    expect(screen.getByText('pick-online')).toBeTruthy();
    expect(screen.queryByText('not-found-search')).toBeNull();
  });

  it('creates a custom food for a barcode that was not found and selects it', async () => {
    const onAddFoods = renderModal();
    await press('scan');
    await press('not-found-create');

    expect(screen.getByText('barcode:123')).toBeTruthy();
    await press('save-custom');

    expect(screen.queryByText('save-custom')).toBeNull();
    add();
    expect(onAddFoods).toHaveBeenCalledWith([
      { food: expect.objectContaining({ id: 'new' }), amount: 100 },
    ]);
  });

  it('selects scanned food with volume fields onto foodSelections and forwards them when added', async () => {
    const onAddFoods = renderModal();
    fireEvent.click(screen.getByTestId('food-rice'));
    await press('scan');
    await press('add-scanned-volume');

    expect(onAddFoods).not.toHaveBeenCalled();

    add();

    expect(onAddFoods).toHaveBeenCalledWith([
      { food: rice, amount: 100 },
      {
        food: expect.objectContaining({ id: 'scanned-1' }),
        amount: 240,
        enteredUnit: 'cup',
        enteredAmount: 1,
        gramsPerMl: 1.03,
      },
    ]);
  });

  it('catches barcode lookup errors and reports them via handleError', async () => {
    const dbError = new Error('DB read failed');
    jest.mocked(FoodService.getFoodByBarcode).mockRejectedValueOnce(dbError);
    renderModal();

    await press('scan');

    expect(handleError).toHaveBeenCalledWith(
      dbError,
      'AddFoodItemToMealModal.handleBarcodeScanned'
    );
    expect(screen.queryByText('add-scanned-volume')).toBeNull();
  });
});

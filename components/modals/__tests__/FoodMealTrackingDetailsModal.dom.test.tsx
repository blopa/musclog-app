import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { FoodMealTrackingDetailsModal } from '@/components/modals/FoodMealTrackingDetailsModal';
import type Food from '@/database/models/Food';
import type Meal from '@/database/models/Meal';
import { FoodService } from '@/database/services/FoodService';

// A declaration, so it exists when the mocks below are built for the hoisted import.
function mockNull() {
  return null;
}

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('react-native-keyboard-controller', () => ({}));
jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => require('date-fns/locale').enUS,
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
let mockUnits = 'metric';
let mockAlwaysAllowFoodEditing = false;
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    units: mockUnits,
    foodSearchSource: 'openfood',
    alwaysAllowFoodEditing: mockAlwaysAllowFoodEditing,
  }),
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    productServingSize,
    allowVolume,
    onChange,
  }: {
    value: { amount: number; enteredUnit?: string; enteredAmount?: number; gramsPerMl?: number };
    productServingSize?: number;
    allowVolume?: boolean;
    onChange: (next: {
      amount: number;
      enteredUnit?: string;
      enteredAmount?: number;
      gramsPerMl?: number;
    }) => void;
  }) => (
    <div>
      <button
        data-product-serving-size={productServingSize ?? ''}
        data-allow-volume={String(Boolean(allowVolume))}
        onClick={() => onChange({ amount: value.amount + 10 })}
        type="button"
      >
        amount {value.amount}
      </button>
      {allowVolume ? (
        <button
          data-testid="pick-volume"
          onClick={() =>
            onChange({
              amount: 240,
              enteredUnit: 'cup',
              enteredAmount: 1,
              gramsPerMl: 1.03,
            })
          }
          type="button"
        >
          pick-volume
        </button>
      ) : null}
    </div>
  ),
}));
jest.mock('@/hooks/useEnergyUnit', () => {
  const value = { energyUnit: 'kcal', unitLabel: 'kcal', toDisplay: (v: number) => v };
  return { useEnergyUnit: () => value };
});
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/context/SnackbarContext', () => {
  const value = { showSnackbar: jest.fn() };
  return { useSnackbar: () => value };
});
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('@/database/models/Food', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/FoodPortion', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/models/Meal', () => ({ __esModule: true, default: class {} }));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    getFoodByBarcode: jest.fn(async () => null),
    getFoodByExternalId: jest.fn(async () => null),
  },
}));
jest.mock('@/database/services/FoodPortionService', () => ({ FoodPortionService: {} }));
jest.mock('@/database/services/MealService', () => ({ MealService: {} }));
const mockResolveMeals = jest.fn();
jest.mock('@/database/services/mealResolution', () => ({
  ZERO_MEAL_NUTRIENTS: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  resolveMeals: (ids: string[]) => mockResolveMeals(ids),
}));
jest.mock('@/components/modals/EditFoodModal', () => ({
  __esModule: true,
  default: ({
    visible,
    mode,
    fields,
    food,
    onClose,
    onSaveDraft,
  }: {
    visible: boolean;
    mode?: string;
    fields?: string;
    food: {
      name: string;
      brand?: string;
      imageUrl?: string;
      isFavorite: boolean;
      carbs: number;
    };
    onClose: () => void;
    onSaveDraft: (updates: Record<string, unknown>) => void;
  }) =>
    visible ? (
      <div
        data-brand={food.brand ?? ''}
        data-carbs={String(food.carbs)}
        data-favorite={String(food.isFavorite)}
        data-fields={fields ?? ''}
        data-image-url={food.imageUrl ?? ''}
        data-mode={mode ?? ''}
        data-testid="edit-food-modal"
      >
        <button
          onClick={() => {
            onSaveDraft({
              name: 'Edited Oats',
              brand: 'Edited Brand',
              imageUrl: 'file:///edited.jpg',
              isFavorite: true,
              carbs: 42,
            });
            onClose();
          }}
          type="button"
        >
          save-draft-edit
        </button>
      </div>
    ) : null,
}));
const mockUseFoodMealTrackingActions = jest.fn((_params: unknown) => ({
  isAddingFood: false,
  handleAddFood: jest.fn(),
}));
jest.mock('@/hooks/useFoodMealTrackingActions', () => ({
  useFoodMealTrackingActions: (params: unknown) => mockUseFoodMealTrackingActions(params),
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({
  FoodNotFoundModal: ({
    onClose,
    onTryAiScan,
    onSearchAgain,
    onCreateCustom,
    isAiEnabled,
  }: {
    onClose: () => void;
    onTryAiScan?: () => void;
    onSearchAgain?: () => void;
    onCreateCustom?: () => void;
    isAiEnabled?: boolean;
  }) => (
    <div>
      food-not-found
      {isAiEnabled ? (
        <button
          onClick={() => {
            onTryAiScan?.();
            onClose();
          }}
          type="button"
        >
          not-found-ai
        </button>
      ) : null}
      <button
        onClick={() => {
          onSearchAgain?.();
          onClose();
        }}
        type="button"
      >
        not-found-search
      </button>
      <button
        onClick={() => {
          onCreateCustom?.();
          onClose();
        }}
        type="button"
      >
        not-found-create
      </button>
    </div>
  ),
}));
jest.mock('@/components/ai/AiOutputNotice', () => ({ AiOutputNotice: mockNull }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    canEdit,
    onEditPress,
    nutritionalData,
    ingredients,
  }: {
    food?: { name: string; category: string; carbs: number; source?: string };
    canEdit?: boolean;
    onEditPress?: () => void;
    nutritionalData: { calories: number };
    ingredients?: { name: string; grams: number; kcal: number }[];
  }) => (
    <div>
      <div>total {nutritionalData.calories}</div>
      {food ? (
        <div
          data-category={food.category}
          data-name={food.name}
          data-source={food.source ?? ''}
          data-testid="preview-food"
        />
      ) : null}
      {canEdit && onEditPress ? (
        <button onClick={onEditPress} type="button">
          edit-food
        </button>
      ) : null}
      {ingredients?.map((item) => (
        <div key={item.name}>{`${item.name} ${item.grams} ${item.kcal}`}</div>
      ))}
    </div>
  ),
}));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: mockNull }));
jest.mock('@/components/FoodSourceCredit', () => ({ FoodSourceCredit: mockNull }));
jest.mock('@/components/theme/Button', () => ({ Button: mockNull }));
jest.mock('@/components/modals/DatePickerInput', () => ({ DatePickerInput: mockNull }));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: mockNull }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    headerRight,
    children,
  }: {
    visible: boolean;
    headerRight?: React.ReactNode;
    children: React.ReactNode;
  }) =>
    visible ? (
      <>
        {headerRight}
        {children}
      </>
    ) : null,
}));
jest.mock('@/components/modals/TimePickerInput', () => ({ TimePickerInput: mockNull }));
jest.mock('@/components/modals/TimePickerModal', () => ({ TimePickerModal: mockNull }));

describe('FoodMealTrackingDetailsModal barcode lookup', () => {
  it('ends the search with "not found" when the lookup cannot be completed', async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    const onBarcodeLookupComplete = jest.fn();

    render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal
          visible
          barcode="123"
          onClose={jest.fn()}
          onBarcodeLookupComplete={onBarcodeLookupComplete}
        />
      </QueryClientProvider>
    );

    await waitFor(() => expect(screen.getByText('food-not-found')).toBeTruthy());
    expect(onBarcodeLookupComplete).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});

describe('FoodMealTrackingDetailsModal saved meal', () => {
  it('shows the totals and ingredients of a saved meal', async () => {
    const meal = { id: 'meal-1', isFavorite: false, resolvedNutritionBasis: 'per_recipe' };
    const nutrients = { calories: 300, protein: 10, carbs: 50, fat: 5, fiber: 8 };
    mockResolveMeals.mockResolvedValue(
      new Map([
        [
          meal.id,
          {
            totalNutrients: nutrients,
            rawGrams: 80,
            foods: [{ food: { name: 'Oats' }, referenceGrams: 80, nutrients }],
            subrecipes: [],
          },
        ],
      ])
    );

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible meal={meal as unknown as Meal} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    expect(await screen.findByText('Oats 80 300')).toBeTruthy();
    expect(screen.getByText('total 300')).toBeTruthy();
  });

  it('keeps the amount the person typed when the units or language change under it', async () => {
    const meal = { id: 'meal-1', isFavorite: false, resolvedNutritionBasis: 'per_recipe' };
    const nutrients = { calories: 300, protein: 10, carbs: 50, fat: 5, fiber: 8 };
    mockResolveMeals.mockResolvedValue(
      new Map([[meal.id, { totalNutrients: nutrients, rawGrams: 80, foods: [], subrecipes: [] }]])
    );
    const element = (
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible meal={meal as unknown as Meal} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    mockUnits = 'metric';
    const { rerender } = render(element);
    expect(await screen.findByText('amount 80')).toBeTruthy();

    fireEvent.click(screen.getByText('amount 80'));
    expect(screen.getByText('amount 90')).toBeTruthy();

    mockUnits = 'imperial';
    rerender(element);
    await waitFor(() => expect(mockResolveMeals).toHaveBeenCalledTimes(2));

    expect(await screen.findByText('amount 90')).toBeTruthy();
    expect(screen.queryByText('amount 80')).toBeNull();
    mockUnits = 'metric';
  });
});

describe('FoodMealTrackingDetailsModal external search local resolution and favorites', () => {
  beforeEach(() => {
    (FoodService.getFoodByBarcode as jest.Mock).mockReset().mockResolvedValue(null);
    (FoodService.getFoodByExternalId as jest.Mock).mockReset().mockResolvedValue(null);
    mockUseFoodMealTrackingActions.mockClear();
  });

  it('resolves existing local food for Open Food Facts search product and initializes isFavorite', async () => {
    const existingFood = {
      id: 'food-local-1',
      name: 'Saved Oats',
      brand: 'Quaker',
      barcode: '3017620425035',
      calories: 380,
      protein: 13,
      carbs: 67,
      fat: 7,
      fiber: 10,
      micros: {},
      isFavorite: true,
      resolvedNutritionBasis: 'per_100g',
      getDefaultPortionAsync: jest.fn(async () => null),
    };
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValue(existingFood);

    const productFromSearch = {
      source: 'openfood',
      code: '3017620425035',
      product_name: 'Remote Oats',
      nutriments: {
        'energy-kcal_100g': 380,
        proteins_100g: 13,
        carbohydrates_100g: 67,
        fat_100g: 7,
      },
    };

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal
          visible
          productFromSearch={productFromSearch}
          onClose={jest.fn()}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('3017620425035');
    });

    await waitFor(() => {
      const lastCall = mockUseFoodMealTrackingActions.mock.calls.at(-1)?.[0] as
        | { target: { kind: string; food?: unknown }; selection: { isFavorite: boolean } }
        | undefined;
      expect(lastCall?.target).toEqual(
        expect.objectContaining({
          kind: 'existingFood',
          food: existingFood,
        })
      );
      expect(lastCall?.selection.isFavorite).toBe(true);
    });

    expect(screen.getByText('meals.favorited')).toBeTruthy();
    expect(screen.getByLabelText('food.manageFoodLibrary.removeFromFavorites')).toBeTruthy();
  });

  it('shows favorited state for a favorited food prop and resets on food switch or close', async () => {
    const favoritedFood = {
      id: 'food-fav',
      name: 'Greek Yogurt',
      calories: 100,
      protein: 10,
      carbs: 4,
      fat: 5,
      fiber: 0,
      micros: {},
      isFavorite: true,
      resolvedNutritionBasis: 'per_100g',
      getDefaultPortionAsync: jest.fn(async () => null),
    } as unknown as Food;

    const nonFavoritedFood = {
      id: 'food-plain',
      name: 'Plain Rice',
      calories: 130,
      protein: 2.7,
      carbs: 28,
      fat: 0.3,
      fiber: 0.4,
      micros: {},
      isFavorite: false,
      resolvedNutritionBasis: 'per_100g',
      getDefaultPortionAsync: jest.fn(async () => null),
    } as unknown as Food;

    const client = new QueryClient();
    const onClose = jest.fn();

    const { rerender } = render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible food={favoritedFood} onClose={onClose} />
      </QueryClientProvider>
    );

    expect(screen.getByText('meals.favorited')).toBeTruthy();
    expect(screen.getByLabelText('food.manageFoodLibrary.removeFromFavorites')).toBeTruthy();

    rerender(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible food={nonFavoritedFood} onClose={onClose} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('food.foodDetails.addFavorite')).toBeTruthy();
    });
    expect(screen.queryByText('meals.favorited')).toBeNull();
    expect(screen.getByLabelText('food.foodDetails.addFavorite')).toBeTruthy();

    // Toggle favorite on while viewing nonFavoritedFood, then close and reopen
    fireEvent.click(screen.getByLabelText('food.foodDetails.addFavorite'));
    expect(screen.getByText('meals.favorited')).toBeTruthy();

    rerender(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible={false} food={nonFavoritedFood} onClose={onClose} />
      </QueryClientProvider>
    );

    rerender(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible food={nonFavoritedFood} onClose={onClose} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('food.foodDetails.addFavorite')).toBeTruthy();
    });
    expect(screen.queryByText('meals.favorited')).toBeNull();
  });

  it('skips local food lookup for AI search products', async () => {
    const aiProduct = {
      source: 'ai',
      product_name: 'Homemade Bowl',
      nutriments: {
        'energy-kcal_100g': 200,
        proteins_100g: 15,
        carbohydrates_100g: 20,
        fat_100g: 6,
      },
    };

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible productFromSearch={aiProduct} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('total 200')).toBeTruthy();
    });
    expect(FoodService.getFoodByBarcode).not.toHaveBeenCalled();
    expect(FoodService.getFoodByExternalId).not.toHaveBeenCalled();
  });

  it('resolves existing local food for CNF and USDA search products', async () => {
    const existingCnf = {
      id: 'food-cnf-1',
      name: 'Cheddar Cheese',
      calories: 402,
      protein: 25,
      carbs: 1.3,
      fat: 33,
      fiber: 0,
      micros: {},
      isFavorite: false,
      resolvedNutritionBasis: 'per_100g',
      getDefaultPortionAsync: jest.fn(async () => null),
    };
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValueOnce(existingCnf);

    const cnfProduct = {
      source: 'cnf',
      foodCode: 7215,
      name: 'Cheddar Cheese',
      groupName: 'Dairy',
      comment: '',
      nutrition: { kcal: 402, protein: 25, carbs: 1.3, fat: 33, fiber: 0 },
      measures: [],
    };

    const client = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible productFromSearch={cnfProduct} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('cnf:7215');
    });

    const existingUsda = {
      ...existingCnf,
      id: 'food-usda-1',
      name: 'USDA Peanut Butter',
      isFavorite: true,
    };
    (FoodService.getFoodByExternalId as jest.Mock).mockResolvedValueOnce(null);
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValueOnce(existingUsda);

    const usdaProduct = {
      source: 'usda',
      fdcId: 12345,
      gtinUpc: '00112233',
      description: 'Peanut Butter',
      foodNutrients: [],
    };

    rerender(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible productFromSearch={usdaProduct} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(FoodService.getFoodByExternalId).toHaveBeenCalledWith('12345');
      expect(FoodService.getFoodByBarcode).toHaveBeenCalledWith('00112233');
    });

    await waitFor(() => {
      expect(screen.getByText('meals.favorited')).toBeTruthy();
    });
  });
});

describe('FoodMealTrackingDetailsModal serving size parsing', () => {
  it.each([
    ['2 slices (56.5g)', '56.5'],
    ['1 cup (240 ml)', '240'],
    ['1 bar', '100'],
  ])(
    'parses %s to %s instead of falling back to the leading item count',
    async (servingSizeStr, expected) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={client}>
          <FoodMealTrackingDetailsModal
            visible
            productFromSearch={{
              source: 'openfood',
              code: '999',
              name: 'Bread',
              serving_size: servingSizeStr,
              calories: 250,
              protein: 8,
              carbs: 45,
              fat: 3,
              fiber: 4,
            }}
            onClose={jest.fn()}
          />
        </QueryClientProvider>
      );

      await waitFor(() => {
        const btn = screen.getByRole('button', { name: /amount/ });
        expect(btn.getAttribute('data-product-serving-size')).toBe(expected);
        expect(btn.textContent).toBe(`amount ${expected}`);
      });
    }
  );
});

describe('FoodMealTrackingDetailsModal EditFoodModal draft and external volume', () => {
  beforeEach(() => {
    mockAlwaysAllowFoodEditing = false;
    (FoodService.getFoodByBarcode as jest.Mock).mockReset().mockResolvedValue(null);
    (FoodService.getFoodByExternalId as jest.Mock).mockReset().mockResolvedValue(null);
    mockUseFoodMealTrackingActions.mockClear();
  });

  it('passes volume entry to tracking actions even for external products', async () => {
    const productFromSearch = {
      source: 'openfood',
      code: '555666',
      product_name: 'Oat Milk',
      nutriments: {
        'energy-kcal_100g': 45,
        proteins_100g: 1,
        carbohydrates_100g: 6.5,
        fat_100g: 1.5,
      },
    };

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal
          visible
          productFromSearch={productFromSearch}
          onClose={jest.fn()}
        />
      </QueryClientProvider>
    );

    const pickVolumeButton = await screen.findByTestId('pick-volume');
    fireEvent.click(pickVolumeButton);

    await waitFor(() => {
      const lastCall = mockUseFoodMealTrackingActions.mock.calls.at(-1)?.[0] as
        | {
            selection: {
              servingSize: number;
              volume?: { enteredUnit?: string; enteredAmount?: number; gramsPerMl?: number };
            };
          }
        | undefined;
      expect(lastCall?.selection.servingSize).toBe(240);
      expect(lastCall?.selection.volume).toEqual({
        enteredUnit: 'cup',
        enteredAmount: 1,
        gramsPerMl: 1.03,
      });
    });
  });

  it('opens EditFoodModal mode="draft" fields="full" and propagates brand, imageUrl, isFavorite, and carbs', async () => {
    mockAlwaysAllowFoodEditing = true;
    const existingFood = {
      id: 'food-edit-1',
      name: 'Original Oats',
      brand: 'Original Brand',
      imageUrl: 'https://example.com/oats.jpg',
      calories: 380,
      protein: 13,
      carbs: 67,
      fat: 7,
      fiber: 10,
      micros: {},
      isFavorite: false,
      resolvedNutritionBasis: 'per_100g',
      getDefaultPortionAsync: jest.fn(async () => null),
    } as unknown as Food;

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal visible food={existingFood} onClose={jest.fn()} />
      </QueryClientProvider>
    );

    expect(screen.queryByTestId('edit-food-modal')).toBeNull();
    fireEvent.click(screen.getByText('edit-food'));

    const editor = screen.getByTestId('edit-food-modal');
    expect(editor.getAttribute('data-mode')).toBe('draft');
    expect(editor.getAttribute('data-fields')).toBe('full');
    expect(editor.getAttribute('data-brand')).toBe('Original Brand');
    expect(editor.getAttribute('data-image-url')).toBe('https://example.com/oats.jpg');
    expect(editor.getAttribute('data-favorite')).toBe('false');
    expect(editor.getAttribute('data-carbs')).toBe('67');

    fireEvent.click(screen.getByText('save-draft-edit'));

    await waitFor(() => {
      const preview = screen.getByTestId('preview-food');
      expect(preview.getAttribute('data-name')).toBe('Edited Oats');
      expect(preview.getAttribute('data-category')).toBe('Edited Brand');
    });

    expect(screen.getByText('meals.favorited')).toBeTruthy();

    const lastCall = mockUseFoodMealTrackingActions.mock.calls.at(-1)?.[0] as
      | {
          selection: { isFavorite: boolean };
          nutrition: {
            nutritionalData: { carbs: number };
            editedOverrides: Record<string, unknown> | null;
          };
        }
      | undefined;
    expect(lastCall?.selection.isFavorite).toBe(true);
    expect(lastCall?.nutrition.nutritionalData.carbs).toBe(42);
    expect(lastCall?.nutrition.editedOverrides).toEqual({
      name: 'Edited Oats',
      brand: 'Edited Brand',
      imageUrl: 'file:///edited.jpg',
      carbs: 42,
    });
  });

  it('uses canonical per-100g nutrition and source resolution for USDA Branded search results without rescaling by servingSize', async () => {
    const brandedUsdaProduct = {
      source: 'usda',
      fdcId: 8888,
      dataType: 'Branded',
      servingSize: 50,
      servingSizeUnit: 'g',
      description: 'Branded Granola',
      foodNutrients: [
        { nutrientNumber: '1008', value: 400 },
        { nutrientNumber: '1003', value: 10 },
        { nutrientNumber: '1005', value: 60 },
        { nutrientNumber: '1004', value: 12 },
      ],
    };

    render(
      <QueryClientProvider client={new QueryClient()}>
        <FoodMealTrackingDetailsModal
          visible
          productFromSearch={brandedUsdaProduct}
          onClose={jest.fn()}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('total 400')).toBeTruthy();
    });

    const preview = screen.getByTestId('preview-food');
    expect(preview.getAttribute('data-source')).toBe('usda');
  });
});

describe('FoodMealTrackingDetailsModal not-found actions', () => {
  const renderNotFound = (
    props: Partial<React.ComponentProps<typeof FoodMealTrackingDetailsModal>>
  ) => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
    render(
      <QueryClientProvider client={client}>
        <FoodMealTrackingDetailsModal visible barcode="123" onClose={jest.fn()} {...props} />
      </QueryClientProvider>
    );
    return screen.findByText('food-not-found');
  };

  it.each([
    ['not-found-ai', 'onReadLabel'],
    ['not-found-search', 'onSearchByName'],
    ['not-found-create', 'onCreateFood'],
  ] as const)('runs the %s action and then closes', async (buttonText, handlerName) => {
    const onClose = jest.fn();
    const handler = jest.fn();
    await renderNotFound({
      onClose,
      notFoundActions: {
        onReadLabel: handler,
        onSearchByName: handler,
        onCreateFood: handler,
        [handlerName]: handler,
      },
    });

    fireEvent.click(screen.getByText(buttonText));
    expect(handler).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(handler.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0]);
  });

  it('hides the label scan when notFoundActions has no onReadLabel', async () => {
    await renderNotFound({
      onClose: jest.fn(),
      notFoundActions: { onSearchByName: jest.fn(), onCreateFood: jest.fn() },
    });

    expect(screen.queryByText('not-found-ai')).toBeNull();
  });

  it.each(['not-found-search', 'not-found-create'])(
    'only closes when %s is tapped and notFoundActions is not given',
    async (buttonText) => {
      const onClose = jest.fn();
      await renderNotFound({ onClose });

      fireEvent.click(screen.getByText(buttonText));
      expect(onClose).toHaveBeenCalled();
    }
  );
});

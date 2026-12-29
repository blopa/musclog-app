import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ScannedFoodDetailsModal } from '@/components/modals/ScannedFoodDetailsModal';
import { FoodMealTrackingActionService } from '@/database/services/FoodMealTrackingActionService';
import { FoodService } from '@/database/services/FoodService';

let mockLookup: object = {};
let mockAlwaysAllowFoodEditing = false;

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/database/database-instance', () => ({ database: {} }));
jest.mock('react-i18next', () => {
  const value = { t: (key: string) => key, i18n: { language: 'en-US' } };
  return { useTranslation: () => value };
});
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    intuitiveEatingMode: false,
    alwaysAllowFoodEditing: mockAlwaysAllowFoodEditing,
  }),
}));
jest.mock('@/hooks/useFoodProductDetails', () => ({ useFoodProductDetails: () => mockLookup }));
jest.mock('@/hooks/useAlternateBarcodeSource', () => ({
  useAlternateBarcodeSource: () => ({ refetchedProductDetails: null }),
}));
jest.mock('@/database/services/FoodMealTrackingActionService', () => ({
  FoodMealTrackingActionService: {
    createFoodFromExternalProduct: jest.fn(),
    updateExternalFood: jest.fn(),
  },
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    getFoodByBarcode: jest.fn(async () => null),
  },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/components/cards/FoodNutritionSectionCard', () => ({
  FoodNutritionSectionCard: ({
    food,
    canEdit,
    onEditPress,
  }: {
    food?: { name: string; category: string; carbs: number };
    canEdit?: boolean;
    onEditPress?: () => void;
  }) => (
    <div>
      {food ? (
        <div
          data-testid="scanned-preview-food"
          data-carbs={String(food.carbs)}
          data-category={food.category}
          data-name={food.name}
        />
      ) : null}
      {canEdit && onEditPress ? (
        <button onClick={onEditPress} type="button">
          edit-scanned-food
        </button>
      ) : null}
    </div>
  ),
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    allowVolume,
    onChange,
  }: {
    value: { amount: number };
    allowVolume?: boolean;
    onChange: (next: {
      amount: number;
      enteredUnit?: string;
      enteredAmount?: number;
      gramsPerMl?: number;
    }) => void;
  }) => (
    <div>
      <span data-testid="scanned-amount-value">{value.amount}</span>
      {allowVolume ? (
        <button
          data-testid="scanned-pick-volume"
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
              name: 'Edited Yogurt',
              brand: 'Farmhouse',
              imageUrl: 'file:///yogurt.jpg',
              isFavorite: true,
              carbs: 15,
            });
            onClose();
          }}
          type="button"
        >
          save-scanned-draft
        </button>
      </div>
    ) : null,
}));
jest.mock('@/components/FoodSourceCredit', () => ({ FoodSourceCredit: () => null }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    children,
    footer,
  }: {
    visible: boolean;
    children?: React.ReactNode;
    footer?: React.ReactNode;
  }) =>
    visible ? (
      <div data-testid="sheet">
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress} type="button">
      {label}
    </button>
  ),
}));
jest.mock('@/components/modals/FoodNotFoundModal', () => ({
  FoodNotFoundModal: ({
    barcode,
    onReadLabel,
    onSearchByName,
    onCreateCustom,
  }: {
    barcode: string;
    onReadLabel?: () => void;
    onSearchByName: () => void;
    onCreateCustom: () => void;
  }) => (
    <div>
      <span>barcode:{barcode}</span>
      <span>label:{String(!!onReadLabel)}</span>
      <button onClick={onSearchByName}>search</button>
      <button onClick={onCreateCustom}>create</button>
    </div>
  ),
}));

const renderModal = () => {
  const props = { onSearchAgain: jest.fn(), onCreateCustom: jest.fn() };
  render(<ScannedFoodDetailsModal visible onClose={jest.fn()} barcode="123" {...props} />);
  return props;
};

const yogurtLookup = {
  data: {
    status: 'success',
    source: 'openfood',
    product: {
      code: '123',
      product_name: 'Plain Yogurt',
      brands: 'Dairy Co',
      image_url: 'https://example.com/yogurt.jpg',
      nutriments: {
        'energy-kcal_100g': 60,
        proteins_100g: 5,
        carbohydrates_100g: 4,
        fat_100g: 2,
      },
    },
  },
  isLoading: false,
  isError: false,
};

describe('ScannedFoodDetailsModal lookup without a product', () => {
  it('offers search and create, without the AI scan, when the barcode is unknown', () => {
    mockLookup = { data: { status: 'failure' }, isLoading: false, isError: false };
    const { onSearchAgain, onCreateCustom } = renderModal();

    expect(screen.getByText('barcode:123')).toBeTruthy();
    expect(screen.getByText('label:false')).toBeTruthy();
    fireEvent.click(screen.getByText('search'));
    fireEvent.click(screen.getByText('create'));

    expect(onSearchAgain).toHaveBeenCalled();
    expect(onCreateCustom).toHaveBeenCalled();
  });

  it('shows neither while the lookup is running', () => {
    mockLookup = { data: undefined, isLoading: true, isError: false };
    renderModal();

    expect(screen.getByText('common.loading')).toBeTruthy();
    expect(screen.queryByText('create')).toBeNull();
  });

  it('does not call a failed lookup "not found" and lets it be retried', () => {
    const refetch = jest.fn();
    mockLookup = { data: undefined, isLoading: false, isError: true, refetch };
    renderModal();

    expect(screen.queryByText('create')).toBeNull();
    expect(screen.getByText('food.addFoodItemToMeal.lookupFailed')).toBeTruthy();
    fireEvent.click(screen.getByText('common.tryAgain'));
    expect(refetch).toHaveBeenCalled();
  });
});

describe('ScannedFoodDetailsModal draft edit and volume forwarding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAlwaysAllowFoodEditing = true;
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValue(null);
  });

  it('edits brand, imageUrl, isFavorite, and carbs via EditFoodModal and forwards volume in onAddFood', async () => {
    const createdFood = { id: 'created-1', name: 'Edited Yogurt' };
    (FoodMealTrackingActionService.createFoodFromExternalProduct as jest.Mock).mockResolvedValue(
      createdFood
    );
    mockLookup = yogurtLookup;

    const onAddFood = jest.fn();
    const onClose = jest.fn();
    render(
      <ScannedFoodDetailsModal visible onClose={onClose} barcode="123" onAddFood={onAddFood} />
    );

    fireEvent.click(screen.getByText('edit-scanned-food'));

    const editor = screen.getByTestId('edit-food-modal');
    expect(editor.getAttribute('data-mode')).toBe('draft');
    expect(editor.getAttribute('data-fields')).toBe('full');
    expect(editor.getAttribute('data-brand')).toBe('Dairy Co');
    expect(editor.getAttribute('data-image-url')).toBe('https://example.com/yogurt.jpg');
    expect(editor.getAttribute('data-favorite')).toBe('false');
    expect(editor.getAttribute('data-carbs')).toBe('4');

    fireEvent.click(screen.getByText('save-scanned-draft'));

    const preview = screen.getByTestId('scanned-preview-food');
    expect(preview.getAttribute('data-name')).toBe('Edited Yogurt');
    expect(preview.getAttribute('data-category')).toBe('Farmhouse');

    fireEvent.click(screen.getByTestId('scanned-pick-volume'));
    fireEvent.click(screen.getByText('food.addFoodItemToMeal.addFoodToMeal'));

    await waitFor(() => {
      expect(FoodMealTrackingActionService.createFoodFromExternalProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          barcode: '123',
          isFavorite: true,
          nutrition: expect.objectContaining({
            nutritionalData: expect.objectContaining({ carbs: 15 }),
            editedOverrides: {
              name: 'Edited Yogurt',
              brand: 'Farmhouse',
              imageUrl: 'file:///yogurt.jpg',
              isFavorite: true,
              carbs: 15,
            },
          }),
        })
      );
    });

    expect(onAddFood).toHaveBeenCalledWith({
      food: createdFood,
      amount: 240,
      enteredUnit: 'cup',
      enteredAmount: 1,
      gramsPerMl: 1.03,
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('saves edits to an already saved barcode through updateExternalFood and still adds it', async () => {
    const savedFood = {
      id: 'saved-1',
      imageUrl: 'https://example.com/old.jpg',
      update: jest.fn(async () => {
        throw new Error('Model.update() can only be called from inside of a Writer.');
      }),
    };
    (FoodService.getFoodByBarcode as jest.Mock).mockResolvedValue(savedFood);
    (FoodMealTrackingActionService.updateExternalFood as jest.Mock).mockResolvedValue(savedFood);
    mockLookup = yogurtLookup;

    const onAddFood = jest.fn();
    const onClose = jest.fn();
    render(
      <ScannedFoodDetailsModal visible onClose={onClose} barcode="123" onAddFood={onAddFood} />
    );

    fireEvent.click(screen.getByText('edit-scanned-food'));
    fireEvent.click(screen.getByText('save-scanned-draft'));
    fireEvent.click(screen.getByText('food.addFoodItemToMeal.addFoodToMeal'));

    await waitFor(() => {
      expect(onAddFood).toHaveBeenCalledWith({ food: savedFood, amount: 100 });
    });
    expect(FoodMealTrackingActionService.updateExternalFood).toHaveBeenCalledWith(
      savedFood,
      expect.objectContaining({
        name: 'Edited Yogurt',
        brand: 'Farmhouse',
        barcode: '123',
        imageUrl: 'file:///yogurt.jpg',
        isFavorite: true,
        carbs: 15,
      })
    );
    expect(onClose).toHaveBeenCalled();
    expect(FoodMealTrackingActionService.createFoodFromExternalProduct).not.toHaveBeenCalled();
  });

  it('renders USDA barcode results using getProductName and per-100g nutrition without casts', () => {
    mockLookup = {
      data: {
        status: 'success',
        source: 'usda',
        product: {
          fdcId: 999,
          description: 'USDA Rolled Oats',
          brandOwner: 'Grain Mill',
          foodNutrients: [
            { nutrientNumber: '1008', value: 380 },
            { nutrientNumber: '1003', value: 13 },
            { nutrientNumber: '1005', value: 68 },
            { nutrientNumber: '1004', value: 7 },
          ],
        },
      },
      isLoading: false,
      isError: false,
    };

    render(<ScannedFoodDetailsModal visible onClose={jest.fn()} barcode="123" />);

    const preview = screen.getByTestId('scanned-preview-food');
    expect(preview.getAttribute('data-name')).toBe('USDA Rolled Oats');
    expect(preview.getAttribute('data-carbs')).toBe('68');
  });
});

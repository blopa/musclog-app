import { act, fireEvent, render, screen } from '@testing-library/react';

import EditFoodModal from '@/components/modals/EditFoodModal';
import type { Food } from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { writeDraft } from '@/utils/drafts/draftStore';
import { deleteFoodImage, saveFoodImage } from '@/utils/file';
import { pickAndCropImageFromGallery } from '@/utils/galleryImagePicker';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { label?: string; unit?: string }) =>
      options?.label ? `${options.label} (${options.unit})` : key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => {
  const anyValue: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anyValue),
  });
  return { useTheme: () => anyValue };
});
const mockUseSettings = jest.fn(() => ({ units: 'metric', includeFiberInCarbs: false }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => mockUseSettings(),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    energyUnit: 'kcal',
    toDisplay: (value: number) => value,
    unitLabel: 'kcal',
    fromDisplay: (value: number) => value,
    formatEnergyWithUnit: (value: number) => `${value}`,
  }),
}));
jest.mock('@/hooks/useFormatAppNumber', () => ({
  useFormatAppNumber: () => ({
    formatInteger: (value: number) => `${value}`,
    formatNumber: (value: number) => `${value}`,
  }),
}));
jest.mock('@/hooks/useFoodPortions', () => ({
  useFoodPortions: () => ({ portions: [], isLoading: false, refresh: jest.fn() }),
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => jest.requireActual('react').useState(false),
  useSubModalState: (_visible: boolean, initial: unknown) =>
    jest.requireActual('react').useState(initial),
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: (visible: boolean, onScanned: (code: string) => void) => {
    const [open, setOpen] = jest.requireActual('react').useState(false);
    return {
      openScanner: visible ? () => setOpen(true) : undefined,
      scanner: open ? (
        <button
          onClick={() => {
            onScanned('999888777');
            setOpen(false);
          }}
        >
          mock-barcode-scan
        </button>
      ) : null,
    };
  },
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
    footer,
    onClose,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        <button onClick={onClose}>screen-close</button>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/DiscardChangesModal', () => ({
  DiscardChangesModal: ({ visible, onConfirm }: { visible: boolean; onConfirm: () => void }) =>
    visible ? <button onClick={onConfirm}>confirm-discard</button> : null,
}));
jest.mock('platework/src/components/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('platework/src/components/TextInput', () => ({
  TextInput: ({
    label,
    value,
    onChangeText,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
  }) => (
    <input
      aria-label={label}
      value={value}
      onChange={(event) => onChangeText(event.target.value)}
    />
  ),
}));
jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: { key: string; label: string; value: boolean; onValueChange: (v: boolean) => void }[];
  }) => (
    <>
      {items.map((item) => (
        <input
          key={item.key}
          type="checkbox"
          aria-label={item.label}
          checked={item.value}
          onChange={(event) => item.onValueChange(event.target.checked)}
        />
      ))}
    </>
  ),
}));
jest.mock('platework/src/components/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView } = jest.requireActual('react-native');
  return { KeyboardAwareScrollView: ScrollView };
});
const mockDrafts = new Map<string, unknown>();
jest.mock('@/utils/drafts/draftStore', () => ({
  readDraft: jest.fn(async (kind: string) => mockDrafts.get(kind) ?? null),
  writeDraft: jest.fn(async (kind: string, data: unknown) => {
    mockDrafts.set(kind, JSON.parse(JSON.stringify(data)));
  }),
  deleteDraft: jest.fn(async (kind: string) => {
    mockDrafts.delete(kind);
  }),
}));
jest.mock('@/utils/drafts/draftImages', () => ({
  toStoredImage: (uri?: string) => uri || undefined,
  fromStoredImage: (uri?: string) => uri,
}));
jest.mock('@/database/findLiveIds', () => ({
  findLiveIds: jest.fn(async (_table: string, ids: string[]) => new Set(ids)),
}));
jest.mock('@/components/BarcodeInput', () => ({
  BarcodeInput: ({
    label,
    value,
    onChangeText,
    onScanPress,
  }: {
    label: string;
    value: string;
    onChangeText: (text: string) => void;
    onScanPress?: () => void;
  }) => (
    <div>
      <input
        aria-label={label}
        value={value}
        onChange={(event) => onChangeText(event.target.value)}
      />
      {onScanPress ? <button onClick={onScanPress}>scan-barcode</button> : null}
    </div>
  ),
}));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('platework/src/components/BigNumberInput', () => ({
  BigNumberInput: ({
    label,
    value,
    onChange,
  }: {
    label: string;
    value: string;
    onChange: (text: string) => void;
  }) => (
    <input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));
jest.mock('@/components/modals/PortionSizesPickerModal', () => ({
  PortionSizesPickerModal: () => null,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: ({
    visible,
    initialDate,
  }: {
    visible: boolean;
    initialDate?: Date;
  }) =>
    visible ? (
      <div data-testid="tracking-details" data-initial-date={initialDate?.toISOString() ?? ''} />
    ) : null,
}));
jest.mock('@/database/services/FoodService', () => ({
  FoodService: {
    createCustomFood: jest.fn(async () => ({ id: 'created-food-1' })),
    updateFood: jest.fn(async () => ({})),
  },
}));
jest.mock('@/components/nutrition/NamesYouUseSheet', () => ({
  NamesYouUseSheet: ({
    visible,
    onClose,
    target,
  }: {
    visible: boolean;
    onClose: () => void;
    target: unknown;
  }) =>
    visible ? (
      <div data-testid="names-sheet">
        {JSON.stringify(target)}
        <button onClick={onClose}>names-close</button>
      </div>
    ) : null,
}));
jest.mock('@/components/nutrition/NamesYouUseRow', () => ({
  NamesYouUseRow: ({ count, onEdit }: { count: number | null; onEdit: () => void }) => (
    <button onClick={onEdit}>{`names-row:${count ?? 'none'}`}</button>
  ),
}));
const mockUseFoodAliases = jest.fn(() => ({
  list: { entries: [{ id: 'a1', key: 'rice', name: 'Rice' }], ignoredReason: null },
  hasError: false,
  refresh: jest.fn(),
}));
jest.mock('@/hooks/useFoodAliases', () => ({
  useFoodAliases: (...args: unknown[]) => mockUseFoodAliases(...args),
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/file', () => ({ deleteFoodImage: jest.fn(), saveFoodImage: jest.fn() }));
jest.mock('@/utils/galleryImagePicker', () => ({ pickAndCropImageFromGallery: jest.fn() }));

const nameField = () => screen.getByLabelText('food.newCustomFood.foodName') as HTMLInputElement;
const brandField = () => screen.getByLabelText('food.newCustomFood.brand') as HTMLInputElement;

describe('EditFoodModal', () => {
  const food = {
    id: 'food-1',
    name: 'Rice',
    brand: 'Acme',
    description: '',
    barcode: '',
    imageUrl: '',
    isFavorite: false,
    calories: 130,
    protein: 2.7,
    carbs: 28,
    fat: 0.3,
    fiber: 0.4,
    micros: {},
    resolvedNutritionBasis: 'per_100g',
  } as unknown as Food;

  const openEdit = async (onSave = jest.fn(), onClose = jest.fn()) => {
    render(<EditFoodModal visible food={food} onSave={onSave} onClose={onClose} />);
    await act(async () => {});

    return { onSave, onClose };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSettings.mockReturnValue({ units: 'metric', includeFiberInCarbs: false });
  });

  it('prefills the form and shows the locked serving basis without the serving tabs', async () => {
    await openEdit();

    expect(screen.getByText('food.editFood.title')).toBeTruthy();
    expect(nameField().value).toBe('Rice');
    expect(screen.getByText('food.editFood.servingLocked')).toBeTruthy();
    expect(screen.queryByText('food.portions.100g')).toBeNull();
  });

  it('opens the names sheet for the food from its row and closes it again', async () => {
    await openEdit();

    fireEvent.click(screen.getByText('names-row:1'));
    expect(screen.getByTestId('names-sheet').textContent).toContain('{"foodId":"food-1"}');

    fireEvent.click(screen.getByText('names-close'));
    expect(screen.queryByTestId('names-sheet')).toBeNull();
  });

  it('saves only the changed fields through updateFood and then closes', async () => {
    const { onSave, onClose } = await openEdit();

    fireEvent.change(nameField(), { target: { value: 'Brown rice' } });
    await act(async () => {
      fireEvent.click(screen.getByText('common.saveChanges'));
    });

    expect(FoodService.updateFood).toHaveBeenCalledTimes(1);
    expect(FoodService.updateFood).toHaveBeenCalledWith(
      'food-1',
      expect.objectContaining({ name: 'Brown rice' })
    );
    expect(FoodService.createCustomFood).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledWith({ foodId: 'food-1' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes without writing when nothing changed', async () => {
    const { onSave, onClose } = await openEdit();

    await act(async () => {
      fireEvent.click(screen.getByText('common.saveChanges'));
    });

    expect(FoodService.updateFood).not.toHaveBeenCalled();
    expect(onSave).toHaveBeenCalledWith({ foodId: 'food-1' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the same nutrition form in draft mode and returns micronutrient edits without updating the catalogue', async () => {
    const onSaveDraft = jest.fn();
    const onClose = jest.fn();
    render(
      <EditFoodModal
        mode="draft"
        food={food}
        visible
        maxNameLength={120}
        onClose={onClose}
        onSaveDraft={onSaveDraft}
      />
    );
    expect(nameField().value).toBe('Rice');
    expect(screen.queryByLabelText('food.newCustomFood.brand')).toBeNull();
    fireEvent.click(screen.getByText('food.newCustomFood.micronutrients'));
    fireEvent.change(screen.getByLabelText('food.newCustomFood.sugar (common.units.g)'), {
      target: { value: '2.5' },
    });
    fireEvent.change(nameField(), { target: { value: 'Edited rice' } });
    fireEvent.click(screen.getByText('common.save'));
    expect(onSaveDraft).toHaveBeenCalledWith({ name: 'Edited rice', micros: { sugar: 2.5 } });
    expect(FoodService.updateFood).not.toHaveBeenCalled();
    expect(FoodService.createCustomFood).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before discarding an edit and never writes a draft', async () => {
    const { onClose } = await openEdit();

    fireEvent.change(brandField(), { target: { value: 'Other brand' } });
    fireEvent.click(screen.getByText('screen-close'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(writeDraft).not.toHaveBeenCalled();
  });

  describe('mode="draft" fields="full"', () => {
    it('renders full identity fields, per-serving label, net carbs conversion, and emits full updates on save', async () => {
      jest.mocked(pickAndCropImageFromGallery).mockResolvedValue('file://tmp/cropped.jpg');
      jest.mocked(saveFoodImage).mockResolvedValue('file://foods/saved.jpg');
      const onSaveDraft = jest.fn();
      const onClose = jest.fn();

      render(
        <EditFoodModal
          mode="draft"
          fields="full"
          servingBasis="per_serving"
          food={food}
          visible
          onClose={onClose}
          onSaveDraft={onSaveDraft}
        />
      );

      expect(screen.getByText('food.editFood.servingPerServing')).toBeTruthy();
      expect(screen.getByText('food.newCustomFood.carbsHintNet')).toBeTruthy();
      expect(brandField().value).toBe('Acme');
      expect((screen.getByLabelText('food.newCustomFood.carbsNet') as HTMLInputElement).value).toBe(
        '27.6'
      );

      fireEvent.change(nameField(), { target: { value: 'Custom Jasmine Rice' } });
      fireEvent.change(brandField(), { target: { value: 'Royal' } });
      fireEvent.change(screen.getByLabelText('food.newCustomFood.description'), {
        target: { value: 'Fragrant white rice' },
      });
      fireEvent.click(screen.getByText('scan-barcode'));
      fireEvent.click(screen.getByText('mock-barcode-scan'));
      await act(async () => {
        fireEvent.click(screen.getByLabelText('food.newCustomFood.addPhoto'));
      });
      fireEvent.click(screen.getByLabelText('food.newCustomFood.addToFavorites'));
      // 30 g net carbs + 0.4 g existing fiber -> 30.4 g canonical total carbs
      fireEvent.change(screen.getByLabelText('food.newCustomFood.carbsNet'), {
        target: { value: '30' },
      });

      fireEvent.click(screen.getByText('common.save'));

      expect(onSaveDraft).toHaveBeenCalledWith({
        name: 'Custom Jasmine Rice',
        brand: 'Royal',
        description: 'Fragrant white rice',
        barcode: '999888777',
        imageUrl: 'file://foods/saved.jpg',
        isFavorite: true,
        carbs: 30.4,
      });
      expect(FoodService.updateFood).not.toHaveBeenCalled();
      expect(FoodService.createCustomFood).not.toHaveBeenCalled();
      expect(deleteFoodImage).not.toHaveBeenCalled();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('uses total carbs directly when includeFiberInCarbs is true', () => {
      mockUseSettings.mockReturnValue({ units: 'metric', includeFiberInCarbs: true });
      const onSaveDraft = jest.fn();

      render(
        <EditFoodModal
          mode="draft"
          fields="full"
          food={food}
          visible
          onClose={jest.fn()}
          onSaveDraft={onSaveDraft}
        />
      );

      expect(screen.getByText('food.newCustomFood.carbsHintTotal')).toBeTruthy();
      expect(
        (screen.getByLabelText('food.newCustomFood.carbsTotal') as HTMLInputElement).value
      ).toBe('28');

      fireEvent.change(screen.getByLabelText('food.newCustomFood.carbsTotal'), {
        target: { value: '31' },
      });
      fireEvent.click(screen.getByText('common.save'));

      expect(onSaveDraft).toHaveBeenCalledWith({ carbs: 31 });
    });

    it('allows general and per-serving foods without meal-plan bounds errors while rejecting empty/negative values', () => {
      const oilAndServing = {
        ...food,
        calories: 1500,
        protein: 0,
        carbs: 0,
        fat: 150,
        fiber: 0,
      };
      const onSaveDraft = jest.fn();

      render(
        <EditFoodModal
          mode="draft"
          fields="full"
          servingBasis="per_serving"
          food={oilAndServing}
          visible
          onClose={jest.fn()}
          onSaveDraft={onSaveDraft}
        />
      );

      expect(screen.queryByText('food.estimateReview.invalidNutrition')).toBeNull();
      fireEvent.change(screen.getByLabelText('food.newCustomFood.calories'), {
        target: { value: '0' },
      });
      fireEvent.change(screen.getByLabelText('food.newCustomFood.fat'), {
        target: { value: '0' },
      });
      expect(screen.queryByText('food.estimateReview.invalidNutrition')).toBeNull();

      fireEvent.change(screen.getByLabelText('food.newCustomFood.calories'), {
        target: { value: '' },
      });
      expect(screen.getByText('food.estimateReview.invalidNutrition')).toBeTruthy();
      fireEvent.click(screen.getByText('common.save'));
      expect(onSaveDraft).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText('food.newCustomFood.calories'), {
        target: { value: '0' },
      });
      fireEvent.click(screen.getByText('common.save'));
      expect(onSaveDraft).toHaveBeenCalledWith({ calories: 0, fat: 0 });
    });

    it('cleans up the session image on discard without deleting the original image', async () => {
      jest.mocked(pickAndCropImageFromGallery).mockResolvedValue('file://tmp/new.jpg');
      jest.mocked(saveFoodImage).mockResolvedValue('file://foods/session-only.jpg');
      const onClose = jest.fn();
      const onSaveDraft = jest.fn();

      render(
        <EditFoodModal
          mode="draft"
          fields="full"
          food={{ ...food, imageUrl: 'file://foods/original.jpg' }}
          visible
          onClose={onClose}
          onSaveDraft={onSaveDraft}
        />
      );

      await act(async () => {
        fireEvent.click(screen.getByLabelText('food.newCustomFood.addPhoto'));
      });
      fireEvent.click(screen.getByText('screen-close'));
      expect(onClose).not.toHaveBeenCalled();

      fireEvent.click(screen.getByText('confirm-discard'));
      expect(deleteFoodImage).toHaveBeenCalledTimes(1);
      expect(deleteFoodImage).toHaveBeenCalledWith('file://foods/session-only.jpg');
      expect(onSaveDraft).not.toHaveBeenCalled();
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});

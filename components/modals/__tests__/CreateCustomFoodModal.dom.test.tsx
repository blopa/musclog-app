import { act, fireEvent, render, screen } from '@testing-library/react';

import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';

import type { Food } from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import { writeDraft } from '@/utils/drafts/draftStore';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'en-US', language: 'en-US' },
  }),
}));
jest.mock('@/hooks/useTheme', () => {
  const anyValue: unknown = new Proxy(function () {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anyValue),
  });
  return { useTheme: () => anyValue };
});
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', includeFiberInCarbs: false }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    energyUnit: 'kcal',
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
}));
jest.mock('@/hooks/useNestedModalGuard', () => ({
  NestedModalScope: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloseAfterNestedModals: (onClose: () => void) => ({ closeAfterNested: onClose }),
}));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: () => ({ openScanner: jest.fn(), scanner: null }),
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
jest.mock('@/components/theme/Button', () => ({
  Button: ({ label, onPress }: { label: string; onPress: () => void }) => (
    <button onClick={onPress}>{label}</button>
  ),
}));
jest.mock('@/components/theme/TextInput', () => ({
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
jest.mock('@/components/theme/ToggleInput', () => ({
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
jest.mock('@/components/theme/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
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
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('@/components/MacroInput', () => ({
  MacroInput: ({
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

beforeEach(() => {
  mockDrafts.clear();
});

describe('CreateCustomFoodModal initialName', () => {
  it('opens with the initial name in the food name field', () => {
    render(<CreateCustomFoodModal visible onClose={jest.fn()} initialName="Zorb bar" />);

    expect(nameField().value).toBe('Zorb bar');
  });

  it('shows the name when mounted hidden and then made visible with a name', () => {
    const { rerender } = render(
      <CreateCustomFoodModal visible={false} onClose={jest.fn()} initialName="Zorb bar" />
    );
    rerender(<CreateCustomFoodModal visible onClose={jest.fn()} initialName="Zorb bar" />);

    expect(nameField().value).toBe('Zorb bar');
  });

  it('drops a stale draft when reopened with a new initial name', () => {
    const onClose = jest.fn();
    const { rerender } = render(<CreateCustomFoodModal visible onClose={onClose} />);
    fireEvent.change(nameField(), { target: { value: 'Old typed name' } });
    fireEvent.change(brandField(), { target: { value: 'Old brand' } });

    rerender(<CreateCustomFoodModal visible={false} onClose={onClose} />);
    rerender(<CreateCustomFoodModal visible onClose={onClose} initialName="Zorb bar" />);

    expect(nameField().value).toBe('Zorb bar');
    expect(brandField().value).toBe('');
  });

  it('keeps a typed draft when reopened without an initial name', async () => {
    const onClose = jest.fn();
    const { rerender } = render(<CreateCustomFoodModal visible onClose={onClose} />);
    fireEvent.change(nameField(), { target: { value: 'Typed draft' } });

    rerender(<CreateCustomFoodModal visible={false} onClose={onClose} />);
    await act(async () => {
      rerender(<CreateCustomFoodModal visible onClose={onClose} />);
    });

    expect(nameField().value).toBe('Typed draft');
  });
});

describe('CreateCustomFoodModal draft', () => {
  const openForm = async (initialName?: string) => {
    const onClose = jest.fn();
    const view = render(
      <CreateCustomFoodModal visible onClose={onClose} initialName={initialName} />
    );
    await act(async () => {});

    return { ...view, onClose };
  };

  it('closes without asking and refills the form next time', async () => {
    const first = await openForm();
    fireEvent.change(nameField(), { target: { value: 'Typed name' } });
    fireEvent.change(brandField(), { target: { value: 'Typed brand' } });
    fireEvent.click(screen.getByText('screen-close'));

    expect(first.onClose).toHaveBeenCalledTimes(1);
    first.unmount();
    await openForm();

    expect(nameField().value).toBe('Typed name');
    expect(brandField().value).toBe('Typed brand');
    expect(screen.getByText('common.draft.restored')).toBeTruthy();
  });

  it('empties the form and forgets the draft on start over', async () => {
    const first = await openForm();
    fireEvent.change(nameField(), { target: { value: 'Typed name' } });
    first.unmount();
    await openForm();

    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.startOver'));
    });

    expect(nameField().value).toBe('');
    expect(screen.queryByText('common.draft.restored')).toBeNull();
    expect(mockDrafts.has('food')).toBe(false);
  });

  it('does not restore into a form opened with a searched name', async () => {
    const first = await openForm();
    fireEvent.change(brandField(), { target: { value: 'Typed brand' } });
    first.unmount();

    await openForm('Zorb bar');

    expect(brandField().value).toBe('');
    expect(screen.queryByText('common.draft.restored')).toBeNull();
    expect(mockDrafts.has('food')).toBe(true);
  });
});

describe('CreateCustomFoodModal opened with a name of its own', () => {
  const stored = { foodName: 'Unfinished', brand: 'Old brand' };

  it('leaves the unfinished draft alone while the person types', async () => {
    mockDrafts.set('food', stored);
    const view = render(
      <CreateCustomFoodModal visible onClose={jest.fn()} initialName="Zorb bar" />
    );
    await act(async () => {});

    fireEvent.change(brandField(), { target: { value: 'Typed brand' } });
    view.unmount();
    await act(async () => {});

    expect(mockDrafts.get('food')).toEqual(stored);
  });

  it('asks before throwing away what was typed', async () => {
    const onClose = jest.fn();
    render(<CreateCustomFoodModal visible onClose={onClose} initialName="Zorb bar" />);
    await act(async () => {});
    fireEvent.change(brandField(), { target: { value: 'Typed brand' } });

    fireEvent.click(screen.getByText('screen-close'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes at once when nothing was typed', async () => {
    const onClose = jest.fn();
    render(<CreateCustomFoodModal visible onClose={onClose} initialName="Zorb bar" />);
    await act(async () => {});

    fireEvent.click(screen.getByText('screen-close'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('CreateCustomFoodModal trackFoodAfterSave', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes micros, barcode, and isFavorite to createCustomFood and forwards logDate to tracking modal', async () => {
    const selectedDay = new Date(2026, 4, 10, 12, 0);
    render(
      <CreateCustomFoodModal visible trackFoodAfterSave logDate={selectedDay} onClose={jest.fn()} />
    );
    await act(async () => {});

    fireEvent.change(nameField(), { target: { value: 'Electrolyte Mix' } });
    fireEvent.change(screen.getByLabelText('food.newCustomFood.barcode'), {
      target: { value: '555000111' },
    });
    fireEvent.click(screen.getByLabelText('food.newCustomFood.addToFavorites'));
    fireEvent.click(screen.getByText('food.newCustomFood.micronutrients'));
    fireEvent.change(screen.getByLabelText('food.newCustomFood.sugar'), {
      target: { value: '2.5' },
    });
    fireEvent.change(screen.getByLabelText('Sodium'), {
      target: { value: '0.4' },
    });

    await act(async () => {
      fireEvent.click(screen.getByText('food.newCustomFood.save'));
    });

    expect(FoodService.createCustomFood).toHaveBeenCalledWith(
      'Electrolyte Mix',
      expect.objectContaining({
        micros: { sugar: 2.5, sodium: 0.4 },
      }),
      undefined,
      100,
      'g',
      undefined,
      expect.objectContaining({
        barcode: '555000111',
        isFavorite: true,
        micros: { sugar: 2.5, sodium: 0.4 },
      })
    );

    expect(screen.getByTestId('tracking-details').getAttribute('data-initial-date')).toBe(
      selectedDay.toISOString()
    );
  });
});

describe('CreateCustomFoodModal edit mode', () => {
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
    render(<CreateCustomFoodModal visible food={food} onSave={onSave} onClose={onClose} />);
    await act(async () => {});

    return { onSave, onClose };
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prefills the form and shows the locked serving basis without the serving tabs', async () => {
    await openEdit();

    expect(screen.getByText('food.editFood.title')).toBeTruthy();
    expect(nameField().value).toBe('Rice');
    expect(screen.getByText('food.editFood.servingLocked')).toBeTruthy();
    expect(screen.queryByText('food.portions.100g')).toBeNull();
  });

  it('asks the alias hook for no target when creating a food', async () => {
    render(<CreateCustomFoodModal visible onClose={jest.fn()} />);
    await act(async () => {});

    expect(mockUseFoodAliases).toHaveBeenCalledWith(null, true);
    expect(screen.queryByText(/^names-row:/)).toBeNull();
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

  it('asks before discarding an edit and never writes a draft', async () => {
    const { onClose } = await openEdit();

    fireEvent.change(brandField(), { target: { value: 'Other brand' } });
    fireEvent.click(screen.getByText('screen-close'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('confirm-discard'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(writeDraft).not.toHaveBeenCalled();
  });
});

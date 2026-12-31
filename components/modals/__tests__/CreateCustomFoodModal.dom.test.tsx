import { act, fireEvent, render, screen } from '@testing-library/react';

import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';
import { FoodService } from '@/database/services/FoodService';

jest.mock('@/hooks/useDateFnsLocale', () => ({
  useDateFnsLocale: () => jest.requireActual('date-fns/locale').enUS,
}));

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
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: 'metric', includeFiberInCarbs: false }),
}));
jest.mock('@/hooks/useEnergyUnit', () => ({
  useEnergyUnit: () => ({
    energyUnit: 'kcal',
    unitLabel: 'kcal',
    fromDisplay: (value: number) => value,
    toDisplay: (value: number) => value,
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
jest.mock('@/components/ZoomableThumbnail', () => ({
  ZoomableThumbnail: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('@/components/modals/useBarcodeCameraModal', () => ({
  useBarcodeCameraModal: () => ({ openScanner: jest.fn(), scanner: null }),
}));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
    fixedContent,
    footer,
    onClose,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
    fixedContent?: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        <button onClick={onClose}>screen-close</button>
        {fixedContent}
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
  readDraftEntry: jest.fn(async (kind: string) =>
    mockDrafts.has(kind) ? { data: mockDrafts.get(kind), savedAt: 1 } : null
  ),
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
  },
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

    expect(nameField().value).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
    expect(nameField().value).toBe('Typed draft');
  });
});

describe('CreateCustomFoodModal opened from a barcode', () => {
  it('saves the food with that barcode and hands it back without tracking it', async () => {
    const onClose = jest.fn();
    const onFoodCreated = jest.fn();
    render(
      <CreateCustomFoodModal
        visible
        onClose={onClose}
        initialBarcode="8710000000001"
        onFoodCreated={onFoodCreated}
      />
    );
    fireEvent.change(nameField(), { target: { value: 'Zorb bar' } });

    await act(async () => {
      fireEvent.click(screen.getByText('food.newCustomFood.save'));
    });

    expect(jest.mocked(FoodService.createCustomFood).mock.lastCall?.[6]).toMatchObject({
      barcode: '8710000000001',
    });
    expect(onFoodCreated).toHaveBeenCalledWith({ id: 'created-food-1' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('tracking-details')).toBeNull();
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

    expect(nameField().value).toBe('');
    await act(async () => {
      fireEvent.click(screen.getByText('common.draft.resume'));
    });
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
      fireEvent.click(screen.getByText('common.draft.resume'));
    });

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
    fireEvent.change(screen.getByLabelText('food.newCustomFood.sugar (common.units.g)'), {
      target: { value: '2.5' },
    });
    fireEvent.change(screen.getByLabelText('food.newCustomFood.sodium (dietBalance.units.mg)'), {
      target: { value: '400' },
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

describe('CreateCustomFoodModal live label reading', () => {
  const liveLabelCapture = {
    values: { kcal: 365, protein: 12, carbs: 61, fat: 6.4, fiber: 6.7 },
    checked: { kcal: 365, protein: 12, carbs: 61, fat: 6.4, fiber: 6.7, grams: 100 },
    photo: { uri: 'file:///frame.jpg', isPreview: false },
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prefills the nutrition fields from the captured label', async () => {
    render(<CreateCustomFoodModal visible onClose={jest.fn()} labelCapture={liveLabelCapture} />);
    await act(async () => {});

    expect((screen.getByLabelText('food.newCustomFood.calories') as HTMLInputElement).value).toBe(
      '365'
    );
    expect((screen.getByLabelText('food.newCustomFood.protein') as HTMLInputElement).value).toBe(
      '12'
    );
    expect((screen.getByLabelText('food.newCustomFood.fat') as HTMLInputElement).value).toBe('6.4');
    expect((screen.getByLabelText(/food\.newCustomFood\.carbs/) as HTMLInputElement).value).toBe(
      '61'
    );
  });

  it('opens a per serving reading as per serving and says so', async () => {
    render(
      <CreateCustomFoodModal
        visible
        onClose={jest.fn()}
        labelCapture={{ ...liveLabelCapture, isPerServing: true }}
      />
    );
    await act(async () => {});

    expect(screen.getByText('food.aiCamera.liveLabel.notePerServing')).toBeTruthy();
    expect(screen.getByLabelText('food.foodDetails.servingName')).toBeTruthy();
  });

  it('hands the frame to the AI reader when the fill button is pressed', async () => {
    const onReadLabelWithAi = jest.fn();
    render(
      <CreateCustomFoodModal
        visible
        onClose={jest.fn()}
        labelCapture={liveLabelCapture}
        onReadLabelWithAi={onReadLabelWithAi}
      />
    );
    await act(async () => {});

    fireEvent.click(screen.getByText('food.aiCamera.liveLabel.fillWithAi'));

    expect(onReadLabelWithAi).toHaveBeenCalledWith('file:///frame.jpg');
  });

  it('shows no AI fill button without onReadLabelWithAi', async () => {
    render(<CreateCustomFoodModal visible onClose={jest.fn()} labelCapture={liveLabelCapture} />);
    await act(async () => {});

    expect(screen.queryByText('food.aiCamera.liveLabel.fillWithAi')).toBeNull();
  });
});

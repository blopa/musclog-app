import { fireEvent, render, screen } from '@testing-library/react';

import CreateCustomFoodModal from '@/components/modals/CreateCustomFoodModal';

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
  useSubModalVisibility: () => [false, jest.fn()],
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
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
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
jest.mock('@/components/theme/ToggleInput', () => ({ ToggleInput: () => null }));
jest.mock('@/components/theme/SkeletonLoader', () => ({ SkeletonLoader: () => null }));
jest.mock('react-native-keyboard-controller', () => {
  const { ScrollView } = jest.requireActual('react-native');
  return { KeyboardAwareScrollView: ScrollView };
});
jest.mock('@/components/BarcodeInput', () => ({ BarcodeInput: () => null }));
jest.mock('@/components/FilterTabs', () => ({ FilterTabs: () => null }));
jest.mock('@/components/MacroInput', () => ({ MacroInput: () => null }));
jest.mock('@/components/modals/PortionSizesPickerModal', () => ({
  PortionSizesPickerModal: () => null,
}));
jest.mock('@/components/modals/FoodMealTrackingDetailsModal', () => ({
  FoodMealTrackingDetailsModal: () => null,
}));
jest.mock('@/database/services/FoodService', () => ({ FoodService: {} }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn() }));
jest.mock('@/utils/file', () => ({ deleteFoodImage: jest.fn(), saveFoodImage: jest.fn() }));
jest.mock('@/utils/galleryImagePicker', () => ({ pickAndCropImageFromGallery: jest.fn() }));

const nameField = () => screen.getByLabelText('food.newCustomFood.foodName') as HTMLInputElement;
const brandField = () => screen.getByLabelText('food.newCustomFood.brand') as HTMLInputElement;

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

  it('keeps a typed draft when reopened without an initial name', () => {
    const onClose = jest.fn();
    const { rerender } = render(<CreateCustomFoodModal visible onClose={onClose} />);
    fireEvent.change(nameField(), { target: { value: 'Typed draft' } });

    rerender(<CreateCustomFoodModal visible={false} onClose={onClose} />);
    rerender(<CreateCustomFoodModal visible onClose={onClose} />);

    expect(nameField().value).toBe('Typed draft');
  });
});

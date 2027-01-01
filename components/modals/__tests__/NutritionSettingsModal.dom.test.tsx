import { fireEvent, render, screen } from '@testing-library/react';

import { NutritionSettingsModal } from '@/components/modals/NutritionSettingsModal';

let mockTextReaderDownloadable = true;
const mockHandleChange = jest.fn();

jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({
    visible,
    title,
    children,
  }: {
    visible: boolean;
    title: string;
    children: React.ReactNode;
  }) =>
    visible ? (
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    ) : null,
}));
jest.mock('@/components/modals/ConfirmationModal', () => ({
  ConfirmationModal: ({
    visible,
    confirmLabel,
    onConfirm,
  }: {
    visible: boolean;
    confirmLabel: string;
    onConfirm: () => void;
  }) => (visible ? <button onClick={onConfirm}>{confirmLabel}</button> : null),
}));
jest.mock('@/components/modals/TextReaderSettingsModal', () => ({
  TextReaderSettingsModal: () => null,
}));
jest.mock('@/components/settings/FoodDiarySettingsSection', () => ({
  FoodDiarySettingsSection: () => <div>settings.foodDiary.sectionTitle</div>,
}));
jest.mock('@/components/settings/FoodSearchSourcesSection', () => ({
  FoodSearchSourcesSection: () => <div>food-search-sources</div>,
}));
jest.mock('platework/src/components/ListGroup', () => ({
  ListGroup: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SectionLabel', () => ({
  SectionLabel: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('platework/src/components/SettingsCard', () => ({
  SettingsCard: ({ title, onPress }: { title: string; onPress: () => void }) => (
    <button onClick={onPress}>{title}</button>
  ),
}));
jest.mock('platework/src/components/IconBadge', () => ({ IconBadge: () => null }));
jest.mock('platework/src/components/ToggleInput', () => ({
  ToggleInput: ({
    items,
  }: {
    items: {
      key: string;
      label: string;
      value: boolean;
      onValueChange: (value: boolean) => void;
    }[];
  }) => (
    <div>
      {items.map((item) => (
        <button key={item.key} onClick={() => item.onValueChange(!item.value)}>
          {item.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('platework/src/components/SegmentedControl', () => ({
  SegmentedControl: ({
    options,
    onValueChange,
  }: {
    options: { value: string; label: string }[];
    onValueChange: (value: string) => void;
  }) => (
    <div>
      {options.map((option) => (
        <button key={option.value} onClick={() => onValueChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  ),
}));
jest.mock('@/hooks/useDebouncedSettings', () => ({
  useDebouncedSettings: () => ({
    aiMealCameraFlow: 'detailed',
    disableMinimumCalories: false,
    flushAllPendingChanges: () => Promise.resolve(),
    handleChange: mockHandleChange,
  }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/services/textReader', () => ({
  get isTextReaderDownloadable() {
    return mockTextReaderDownloadable;
  },
}));
jest.mock('@/utils/inBackground', () => ({ inBackground: jest.fn() }));
jest.mock('react-i18next', () => {
  const t = (key: string) => key;

  return {
    initReactI18next: { type: '3rdParty', init: () => undefined },
    useTranslation: () => ({ t, i18n: { language: 'en-US' } }),
  };
});

function renderModal() {
  return render(<NutritionSettingsModal visible onClose={jest.fn()} />);
}

describe('NutritionSettingsModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTextReaderDownloadable = true;
  });

  it('orders its sections', () => {
    const { container } = renderModal();
    const text = container.textContent ?? '';
    const positions = [
      'settings.foodDiary.sectionTitle',
      'settings.nutritionSettings.logging',
      'food-search-sources',
      'settings.nutritionSettings.camera',
      'settings.nutritionSettings.targets',
    ].map((label) => text.indexOf(label));

    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it('asks before disabling the minimum calories and saves only on confirm', () => {
    renderModal();

    fireEvent.click(screen.getByText('settings.advancedSettings.disableMinimumCalories'));
    expect(mockHandleChange).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByText('settings.advancedSettings.disableMinimumCaloriesConfirmButton')
    );
    expect(mockHandleChange).toHaveBeenCalledWith('disableMinimumCalories', true);
  });

  it('saves the quick camera flow', () => {
    renderModal();

    fireEvent.click(screen.getByText('settings.aiSettings.mealCameraFlow.quick'));
    expect(mockHandleChange).toHaveBeenCalledWith('aiMealCameraFlow', 'quick');
  });

  it.each([true, false])('shows the label reader row when downloadable is %s', (downloadable) => {
    mockTextReaderDownloadable = downloadable;
    renderModal();

    expect(Boolean(screen.queryByText('textReader.settings.title'))).toBe(downloadable);
  });
});

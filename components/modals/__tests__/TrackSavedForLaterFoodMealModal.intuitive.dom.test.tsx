/**
 * @jest-environment jsdom
 */

import { render, screen } from '@testing-library/react';

import { TrackSavedForLaterFoodMealModal } from '@/components/modals/TrackSavedForLaterFoodMealModal';

const mockSettings = { intuitiveEatingMode: false };

jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/components/cards/IngredientListModal', () => ({ IngredientListModal: () => null }));
jest.mock('@/components/theme/MacrosPizzaChart', () => ({ MacrosPizzaChart: () => null }));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('platework/src/skin/SkinBox', () => ({
  SkinBox: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SkinPressable: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useSkinInk: () => undefined,
}));
jest.mock('@/hooks/useSubModalVisibility', () => ({
  useSubModalVisibility: () => [false, jest.fn()],
  useSubModalState: (_visible: boolean, initial: boolean) => [initial, jest.fn()],
}));
jest.mock('@/utils/flushLoadingPaint', () => ({ flushLoadingPaint: () => Promise.resolve() }));
jest.mock('@/components/modals/FullScreenModal', () => ({
  FullScreenModal: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/modals/DatePickerInput', () => ({
  DatePickerInput: ({ label }: { label?: string }) => <div>{label ?? 'food.foodDetails.date'}</div>,
}));
jest.mock('@/components/modals/DatePickerModal', () => ({ DatePickerModal: () => null }));
jest.mock('platework/src/components/Button', () => ({ Button: () => null }));
jest.mock('platework/src/components/Slider', () => ({ Slider: () => null }));
jest.mock('platework/src/components/QuoteCallout', () => ({ QuoteCallout: () => null }));
jest.mock('platework/src/components/ScrollableChipRow', () => ({ ScrollableChipRow: () => null }));
jest.mock('react-i18next', () => ({
  initReactI18next: { type: '3rdParty', init: () => undefined },
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

const baseProps = {
  visible: true,
  onClose: jest.fn(),
  onConfirm: jest.fn(),
  mode: 'copy' as const,
  sourceMealType: 'lunch' as const,
  sourceDate: '2026-06-15',
  calories: 450,
  protein: 31,
  carbs: 52,
  fat: 12,
};

describe('TrackSavedForLaterFoodMealModal intuitive eating mode', () => {
  afterEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows the logged calories when intuitive eating is off', () => {
    render(<TrackSavedForLaterFoodMealModal {...baseProps} />);

    expect(screen.getByText('450', { exact: false })).toBeTruthy();
  });

  it('hides the logged calories and macros when intuitive eating is on', () => {
    mockSettings.intuitiveEatingMode = true;

    const { container } = render(<TrackSavedForLaterFoodMealModal {...baseProps} />);

    expect(container.textContent).not.toContain('450');
    expect(container.textContent).not.toContain('31');
  });

  it('renders split percentage, meal type, and date in canonical order without time', () => {
    const { container } = render(
      <TrackSavedForLaterFoodMealModal
        {...baseProps}
        mode="split"
        sourceDate={new Date(2026, 5, 15)}
      />
    );

    const text = container.textContent ?? '';
    const splitPos = text.indexOf('food.actions.splitPercentage');
    const mealTypePos = text.indexOf('food.actions.targetMealType');
    const datePos = text.indexOf('food.actions.targetDate');

    expect(splitPos).toBeGreaterThanOrEqual(0);
    expect(mealTypePos).toBeGreaterThan(splitPos);
    expect(datePos).toBeGreaterThan(mealTypePos);
    expect(screen.queryByText('food.foodDetails.time')).toBeNull();
  });
});

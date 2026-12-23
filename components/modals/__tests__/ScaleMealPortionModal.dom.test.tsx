import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ScaleMealPortionModal } from '@/components/modals/ScaleMealPortionModal';

const mockSettings = { intuitiveEatingMode: false };

jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/hooks/useTheme', () => ({
  useTheme: () => ({ spacing: { gap: { md: 8 }, margin: { '3xl': 24 } } }),
}));
jest.mock('@/hooks/useSettings', () => ({ useSettings: () => mockSettings }));
jest.mock('@/components/BottomPopUp', () => ({
  BottomPopUp: ({
    visible,
    children,
    footer,
  }: React.PropsWithChildren<{ visible: boolean; footer?: React.ReactNode }>) =>
    visible ? (
      <div>
        {children}
        {footer}
      </div>
    ) : null,
}));
jest.mock('@/components/theme/Button', () => ({
  Button: ({
    label,
    onPress,
    disabled,
  }: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) => (
    <button disabled={disabled} onClick={onPress}>
      {label}
    </button>
  ),
}));
jest.mock('@/components/nutrition/FoodAmountInput', () => ({
  FoodAmountInput: ({
    value,
    onChange,
  }: {
    value: { amount: number };
    onChange: (value: { amount: number }) => void;
  }) => (
    <input
      aria-label="grams"
      value={value.amount}
      onChange={(event) => onChange({ amount: Number(event.target.value) })}
    />
  ),
}));
jest.mock('@/components/cards/FoodInfoCard', () => ({
  FoodInfoCard: ({
    food,
    intuitiveMode,
    showName,
    showChart,
  }: {
    food: {
      category: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber?: number;
    };
    intuitiveMode: boolean;
    showName: boolean;
    showChart: boolean;
  }) => (
    <div
      data-testid="macro-preview"
      data-category={food.category}
      data-intuitive={String(intuitiveMode)}
      data-name={String(showName)}
      data-chart={String(showChart)}
    >
      {food.calories}|{food.protein}|{food.carbs}|{food.fat}|{food.fiber}
    </div>
  ),
}));

function renderModal(initialTotalGrams = 200) {
  const onConfirm = jest.fn().mockResolvedValue(undefined);
  render(
    <ScaleMealPortionModal
      visible
      onClose={jest.fn()}
      onConfirm={onConfirm}
      initialTotalGrams={initialTotalGrams}
      mealNutrients={{ calories: 508, protein: 51, carbs: 56, fat: 6, fiber: 8 }}
    />
  );
  return onConfirm;
}

describe('ScaleMealPortionModal', () => {
  beforeEach(() => {
    mockSettings.intuitiveEatingMode = false;
  });

  it('shows scaled macros in the food macro card and confirms the new total', async () => {
    const onConfirm = renderModal();
    const preview = screen.getByTestId('macro-preview');

    expect(preview.textContent).toBe('508|51|56|6|8');
    expect(preview.dataset.category).toBe('food.actions.scaleMealPortionPreview');
    expect(preview.dataset.name).toBe('false');
    expect(preview.dataset.chart).toBe('false');
    fireEvent.change(screen.getByLabelText('grams'), { target: { value: '100' } });
    expect(preview.textContent).toBe('254|25.5|28|3|4');

    fireEvent.click(screen.getByRole('button', { name: 'common.confirm' }));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith(100));
  });

  it('forwards intuitive eating mode to the macro card', () => {
    mockSettings.intuitiveEatingMode = true;
    renderModal();

    expect(screen.getByTestId('macro-preview').dataset.intuitive).toBe('true');
  });

  it('omits the preview when the starting amount is zero', () => {
    renderModal(0);

    expect(screen.queryByTestId('macro-preview')).toBeNull();
  });
});

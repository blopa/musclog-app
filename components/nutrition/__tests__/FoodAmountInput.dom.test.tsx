import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { FoodAmountInput } from '@/components/nutrition/FoodAmountInput';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';

let mockUnits: 'metric' | 'imperial' = 'metric';

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits }),
}));
jest.mock('react-i18next', () => {
  const translate = (key: string, options?: Record<string, string>) =>
    options ? `${key}|${Object.values(options).join('|')}` : key;
  const value = {
    t: translate,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});

type HarnessProps = {
  initial: FoodAmountValue;
  basis?: 'per_100g' | 'per_serving';
  foodGramsPerMl?: number | null;
  onValue?: (value: FoodAmountValue) => void;
};

function Harness({ initial, basis = 'per_100g', foodGramsPerMl, onValue }: HarnessProps) {
  const [value, setValue] = useState(initial);

  return (
    <FoodAmountInput
      label="Amount"
      foodName="Olive oil"
      basis={basis}
      value={value}
      foodGramsPerMl={foodGramsPerMl}
      onChange={(next) => {
        setValue(next);
        onValue?.(next);
      }}
    />
  );
}

describe('FoodAmountInput', () => {
  beforeEach(() => {
    mockUnits = 'metric';
  });

  it('offers mass and the metric volume units for a per-100 g food', () => {
    render(<Harness initial={{ amount: 100 }} />);

    for (const choice of ['mass', 'ml', 'l', 'tsp', 'tbsp', 'cup']) {
      expect(screen.getByTestId(`amount-unit-${choice}`)).toBeTruthy();
    }

    expect(screen.queryByTestId('amount-unit-fl_oz')).toBeNull();
  });

  it('offers fluid ounces instead of litres in imperial mode', () => {
    mockUnits = 'imperial';
    render(<Harness initial={{ amount: 100 }} />);

    expect(screen.getByTestId('amount-unit-fl_oz')).toBeTruthy();
    expect(screen.queryByTestId('amount-unit-l')).toBeNull();
  });

  it('shows no unit chips for a per-serving food', () => {
    render(<Harness initial={{ amount: 1 }} basis="per_serving" />);

    expect(screen.queryByTestId('amount-unit-ml')).toBeNull();
    expect(screen.queryByTestId('amount-unit-mass')).toBeNull();
  });

  it('converts with the food density when a volume unit is picked', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 270 }} foodGramsPerMl={0.9} onValue={onValue} />);

    fireEvent.click(screen.getByTestId('amount-unit-ml'));

    expect(onValue).toHaveBeenLastCalledWith({
      amount: 270,
      enteredUnit: 'ml',
      enteredAmount: 300,
    });
    expect(screen.queryByTestId('density-input')).toBeNull();
  });

  it('asks for the weight of one measure when the food has no density, prefilled like water', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={null} onValue={onValue} />);

    fireEvent.click(screen.getByTestId('amount-unit-tbsp'));

    const input = screen.getByTestId('density-input') as HTMLInputElement;
    expect(input.value).toBe('15');
    expect(onValue).toHaveBeenLastCalledWith(
      expect.objectContaining({ enteredUnit: 'tbsp', gramsPerMl: 1 })
    );
  });

  it('saves a typed weight as the density of the food', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={null} onValue={onValue} />);
    fireEvent.click(screen.getByTestId('amount-unit-tbsp'));

    fireEvent.change(screen.getByTestId('density-input'), { target: { value: '13.5' } });

    const last = onValue.mock.calls.at(-1)?.[0] as FoodAmountValue;
    expect(last.gramsPerMl).toBeCloseTo(0.9, 5);
    expect(last.enteredAmount).toBe(1);
    expect(last.amount).toBeCloseTo(13.5, 1);
  });

  it('marks a weight that cannot be a density as invalid and keeps the last good one', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={null} onValue={onValue} />);
    fireEvent.click(screen.getByTestId('amount-unit-tbsp'));
    const callsBefore = onValue.mock.calls.length;

    fireEvent.change(screen.getByTestId('density-input'), { target: { value: '9999' } });

    expect(onValue.mock.calls).toHaveLength(callsBefore);
    expect(screen.getByText('food.density.invalid')).toBeTruthy();
  });

  it('fills the weight from a reference food', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={null} onValue={onValue} />);
    fireEvent.click(screen.getByTestId('amount-unit-tbsp'));

    fireEvent.click(screen.getByTestId('density-like'));
    fireEvent.click(screen.getByTestId('density-reference-honey'));

    const last = onValue.mock.calls.at(-1)?.[0] as FoodAmountValue;
    expect(last.gramsPerMl).toBeGreaterThan(1.2);
    expect(screen.queryByTestId('density-reference-honey')).toBeNull();
    expect(Number((screen.getByTestId('density-input') as HTMLInputElement).value)).toBeGreaterThan(
      18
    );
  });

  it('hides the density row for a food that has a density until asked', () => {
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={0.92} />);
    fireEvent.click(screen.getByTestId('amount-unit-tbsp'));

    expect(screen.queryByTestId('density-input')).toBeNull();

    fireEvent.click(screen.getByText('food.density.change'));

    expect(screen.getByTestId('density-input')).toBeTruthy();
  });

  it('returns to plain grams and drops the entered unit', () => {
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 100 }} foodGramsPerMl={0.92} onValue={onValue} />);
    fireEvent.click(screen.getByTestId('amount-unit-cup'));

    fireEvent.click(screen.getByTestId('amount-unit-mass'));

    expect(onValue).toHaveBeenLastCalledWith({ amount: 98.9 });
  });

  it('uses the imperial cup size in imperial mode', () => {
    mockUnits = 'imperial';
    const onValue = jest.fn();
    render(<Harness initial={{ amount: 236.59 }} foodGramsPerMl={1} onValue={onValue} />);

    fireEvent.click(screen.getByTestId('amount-unit-cup'));

    expect(onValue).toHaveBeenLastCalledWith({
      amount: 236.59,
      enteredUnit: 'cup',
      enteredAmount: 1,
    });
  });
});

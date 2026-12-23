import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { FoodAmountInput, type FoodAmountInputProps } from '@/components/nutrition/FoodAmountInput';
import type Food from '@/database/models/Food';
import type { FoodAmountValue } from '@/utils/foodAmountEntry';

let mockUnits: 'metric' | 'imperial' = 'metric';
let mockShowFoodWeightUnits = true;
let mockPortions: { name: string; gramWeight: number }[] = [];
let mockLastPortionParams: { visible?: boolean } | undefined;

jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits, showFoodWeightUnits: mockShowFoodWeightUnits }),
}));
jest.mock('@/hooks/useFoodPortions', () => ({
  useFoodPortions: (params?: { visible?: boolean }) => {
    mockLastPortionParams = params;

    return { portions: mockPortions, allGlobalPortions: mockPortions };
  },
}));
jest.mock('react-i18next', () => {
  const translate = (key: string, options?: Record<string, string>) => {
    if (key === 'food.unitGrams') return 'g';
    if (key === 'food.unitOz') return 'oz';
    if (key === 'portionSizes.portionWithValueUnit' && options) {
      return `${options.name} (${options.value} ${options.unit})`;
    }

    return options ? `${key}|${Object.values(options).join('|')}` : key;
  };
  const value = {
    t: translate,
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  };

  return { useTranslation: () => value };
});

type HarnessProps = Partial<Omit<FoodAmountInputProps, 'value' | 'onChange'>> & {
  initial: FoodAmountValue;
  onValue?: (value: FoodAmountValue) => void;
};

function Harness({
  initial,
  basis = 'per_100g',
  foodName = 'Olive oil',
  label = 'Amount',
  onValue,
  ...rest
}: HarnessProps) {
  const [value, setValue] = useState(initial);

  return (
    <FoodAmountInput
      label={label}
      foodName={foodName}
      basis={basis}
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue?.(next);
      }}
      {...rest}
    />
  );
}

describe('FoodAmountInput', () => {
  beforeEach(() => {
    mockUnits = 'metric';
    mockShowFoodWeightUnits = true;
    mockPortions = [];
    mockLastPortionParams = undefined;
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

  it('shows volume choices in a horizontally scrollable unit row', () => {
    const view = render(<Harness initial={{ amount: 100 }} />);
    const scroller = view.container.querySelector('[data-testid="amount-unit-scroll"]');
    expect(scroller).toBeTruthy();
    expect(scroller?.getAttribute('role')).toBe('radiogroup');
    fireEvent.click(screen.getByTestId('amount-unit-cup'));
    expect(screen.getByTestId('amount-unit-cup').getAttribute('aria-checked')).toBe('true');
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

  describe('mass unit selector, servings, and quick sizes (merged ServingSizeSelector)', () => {
    it('hides ounces for metric users when the extra unit preference is off', () => {
      mockShowFoodWeightUnits = false;
      mockPortions = [{ name: 'Portion', gramWeight: 50 }];
      render(
        <Harness
          initial={{ amount: 100 }}
          food={{} as Food}
          showUnitSelector
          allowVolume={false}
          framed
        />
      );

      expect(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' })).toBeTruthy();
      expect(screen.queryByRole('radio', { name: 'food.foodDetails.byOz' })).toBeNull();
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
      expect(screen.getByRole('radio', { name: 'food.foodDetails.servings' })).toBeTruthy();
    });

    it('hides grams for imperial users when the extra unit preference is off', () => {
      mockUnits = 'imperial';
      mockShowFoodWeightUnits = false;
      mockPortions = [{ name: 'Portion', gramWeight: 50 }];
      render(
        <Harness
          initial={{ amount: 100 }}
          food={{} as Food}
          showUnitSelector
          allowVolume={false}
          framed
        />
      );

      expect(screen.queryByRole('radio', { name: 'food.foodDetails.byGrams' })).toBeNull();
      expect(screen.getByRole('radio', { name: 'food.foodDetails.byOz' })).toBeTruthy();
      expect(screen.getByRole('radio', { name: 'food.foodDetails.servings' })).toBeTruthy();
    });

    it('hides the unit selector when preference is off, no servings exist, and volume is off', () => {
      mockShowFoodWeightUnits = false;
      render(<Harness initial={{ amount: 100 }} showUnitSelector allowVolume={false} framed />);

      expect(screen.queryByRole('radio')).toBeNull();
    });

    it('switching g/oz preserves grams, including an untouched field blur', () => {
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 100 }}
          onValue={onValue}
          showUnitSelector
          allowVolume={false}
          framed
        />
      );
      expect(
        screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }).getAttribute('aria-checked')
      ).toBe('true');
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
      expect(screen.getByText(/3\.5/)).toBeTruthy();
      expect(onValue).not.toHaveBeenCalled();
      fireEvent.click(screen.getByText(/3\.5/));
      fireEvent.blur(screen.getByRole('textbox'));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 100 });
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
      expect(screen.getByText('100')).toBeTruthy();
    });

    it('defaults to imperial and steps in the selected unit', () => {
      mockUnits = 'imperial';
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 100 }}
          onValue={onValue}
          showUnitSelector
          allowVolume={false}
          framed
        />
      );
      expect(
        screen.getByRole('radio', { name: 'food.foodDetails.byOz' }).getAttribute('aria-checked')
      ).toBe('true');
      fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
      expect(onValue.mock.lastCall[0].amount).toBeCloseTo(114.1748, 3);
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
      fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
      expect(onValue.mock.lastCall[0].amount).toBeCloseTo(124.1748, 3);
    });

    it('offers a local food serving and updates its amount', () => {
      mockPortions = [{ name: 'Portion', gramWeight: 50 }];
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 100 }}
          onValue={onValue}
          food={{} as Food}
          showUnitSelector
          allowVolume={false}
          framed
        />
      );
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
      fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 125 });
    });

    it('supports volume chips alongside the mass unit selector and returns to grams via By grams', () => {
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 100 }}
          onValue={onValue}
          foodGramsPerMl={1}
          showUnitSelector
          allowVolume
          framed
        />
      );

      expect(screen.queryByTestId('amount-unit-mass')).toBeNull();
      fireEvent.click(screen.getByTestId('amount-unit-cup'));
      expect(onValue).toHaveBeenLastCalledWith({
        amount: 100,
        enteredUnit: 'cup',
        enteredAmount: 0.4,
      });

      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 100 });
    });

    it('renders shared ½× to 2× quick-size chips when referenceMealGrams is provided', () => {
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 200 }}
          onValue={onValue}
          referenceMealGrams={200}
          allowVolume={false}
          roundGrams
          framed
        />
      );

      expect(screen.getByText('½×')).toBeTruthy();
      expect(screen.getByText('1×')).toBeTruthy();
      expect(screen.getByText('1½×')).toBeTruthy();
      expect(screen.getByText('2×')).toBeTruthy();

      fireEvent.click(screen.getByText('1½×'));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 300 });
    });

    it('supports hundredths of a gram for draft weight entry while preserving unit conversion', () => {
      const onValue = jest.fn();
      render(
        <Harness
          initial={{ amount: 100 }}
          onValue={onValue}
          showUnitSelector
          allowVolume={false}
          massFractionDigits={2}
          framed
        />
      );
      fireEvent.click(screen.getByText('100'));
      fireEvent.change(screen.getByRole('textbox'), { target: { value: '0.01' } });
      fireEvent.blur(screen.getByRole('textbox'));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 0.01 });
      fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 0.01 });
    });

    it('does not load portions solely because framed is true', () => {
      mockPortions = [{ name: '100 g', gramWeight: 100 }];
      render(<Harness initial={{ amount: 100 }} allowVolume={false} framed />);

      expect(mockLastPortionParams?.visible).toBe(false);
      expect(screen.queryByText('100 g')).toBeNull();
    });

    it('loads portions and shows quick sizes when showQuickSizes is true without framed', () => {
      mockPortions = [{ name: '100 g', gramWeight: 100 }];
      const onValue = jest.fn();
      render(
        <Harness initial={{ amount: 50 }} onValue={onValue} allowVolume={false} showQuickSizes />
      );

      expect(mockLastPortionParams?.visible).toBe(true);
      fireEvent.click(screen.getByText('100 g'));
      expect(onValue).toHaveBeenLastCalledWith({ amount: 100 });
    });
  });
});

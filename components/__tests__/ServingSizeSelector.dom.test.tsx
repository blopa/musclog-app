import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';

import { ServingSizeSelector } from '@/components/ServingSizeSelector';
import type Food from '@/database/models/Food';

let mockUnits: 'metric' | 'imperial' = 'metric';
let mockShowFoodWeightUnits = true;
let mockPortions: { name: string; gramWeight: number }[] = [];

jest.mock('@/hooks/useTheme', () => ({ useTheme: () => require('@/theme').darkTheme }));
jest.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ units: mockUnits, showFoodWeightUnits: mockShowFoodWeightUnits }),
}));
jest.mock('@/hooks/useFoodPortions', () => ({
  useFoodPortions: () => ({ portions: mockPortions, allGlobalPortions: mockPortions }),
}));
jest.mock('@/lang/lang', () => ({
  __esModule: true,
  default: { t: (key: string) => key, language: 'en-US', resolvedLanguage: 'en-US' },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string>) => {
      if (key === 'food.unitGrams') return 'g';
      if (key === 'food.unitOz') return 'oz';
      if (key === 'portionSizes.portionWithValueUnit' && options) {
        return `${options.name} (${options.value} ${options.unit})`;
      }

      return key;
    },
    i18n: { language: 'en-US', resolvedLanguage: 'en-US' },
  }),
}));

function Harness({
  onChange,
  food,
  productServingSize,
  showUnitSelector = true,
  massFractionDigits,
}: {
  onChange: (value: number) => void;
  food?: Food;
  productServingSize?: number;
  showUnitSelector?: boolean;
  massFractionDigits?: number;
}) {
  const [value, setValue] = useState(100);

  return (
    <ServingSizeSelector
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      food={food}
      productServingSize={productServingSize}
      showUnitSelector={showUnitSelector}
      massFractionDigits={massFractionDigits}
    />
  );
}

beforeEach(() => {
  mockUnits = 'metric';
  mockShowFoodWeightUnits = true;
  mockPortions = [];
});

test('hides ounces for metric users when the extra unit preference is off', () => {
  mockShowFoodWeightUnits = false;
  mockPortions = [{ name: 'Portion', gramWeight: 50 }];
  render(<Harness onChange={jest.fn()} food={{} as Food} />);

  expect(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: 'food.foodDetails.byOz' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
  expect(screen.getByRole('radio', { name: 'food.foodDetails.servings' })).toBeTruthy();
});

test('hides grams for imperial users when the extra unit preference is off', () => {
  mockUnits = 'imperial';
  mockShowFoodWeightUnits = false;
  mockPortions = [{ name: 'Portion', gramWeight: 50 }];
  render(<Harness onChange={jest.fn()} food={{} as Food} />);

  expect(screen.queryByRole('radio', { name: 'food.foodDetails.byGrams' })).toBeNull();
  expect(screen.getByRole('radio', { name: 'food.foodDetails.byOz' })).toBeTruthy();
  expect(screen.getByRole('radio', { name: 'food.foodDetails.servings' })).toBeTruthy();
});

test('hides the unit selector when the preference is off and no servings are available', () => {
  mockShowFoodWeightUnits = false;
  render(<Harness onChange={jest.fn()} />);

  expect(screen.queryByRole('radio')).toBeNull();
});

test('updates available units when the preference changes while mounted', () => {
  function PreferenceHarness() {
    const [showBoth, setShowBoth] = useState(false);
    return (
      <>
        <button onClick={() => setShowBoth(true)}>Enable extra unit</button>
        <PreferenceProvider showBoth={showBoth} />
      </>
    );
  }

  function PreferenceProvider({ showBoth }: { showBoth: boolean }) {
    mockShowFoodWeightUnits = showBoth;
    return <Harness onChange={jest.fn()} />;
  }

  render(<PreferenceHarness />);
  expect(screen.queryByRole('radio', { name: 'food.foodDetails.byOz' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Enable extra unit' }));
  expect(screen.getByRole('radio', { name: 'food.foodDetails.byOz' })).toBeTruthy();
});

test('switching units preserves grams, including an untouched field blur', () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  expect(
    screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }).getAttribute('aria-checked')
  ).toBe('true');
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  expect(screen.getByText(/3\.5/)).toBeTruthy();
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/3\.5/));
  fireEvent.blur(screen.getByRole('textbox'));
  expect(onChange).toHaveBeenLastCalledWith(100);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
  expect(screen.getByText('100')).toBeTruthy();
});

test('defaults to imperial and steps in the selected unit', () => {
  mockUnits = 'imperial';
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  expect(
    screen.getByRole('radio', { name: 'food.foodDetails.byOz' }).getAttribute('aria-checked')
  ).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
  expect(onChange.mock.lastCall[0]).toBeCloseTo(114.1748, 3);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
  fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
  expect(onChange.mock.lastCall[0]).toBeCloseTo(124.1748, 3);
});

test('accepts ounces as input and converts them to grams', () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  fireEvent.click(screen.getByText(/3\.5/));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '2' } });
  expect(onChange.mock.lastCall[0]).toBeCloseTo(56.699, 2);
});

test('offers a local food serving and updates its amount', () => {
  mockPortions = [{ name: 'Portion', gramWeight: 50 }];
  const onChange = jest.fn();
  render(<Harness onChange={onChange} food={{} as Food} />);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
  fireEvent.click(screen.getByRole('button', { name: 'common.increaseValue' }));
  expect(onChange).toHaveBeenLastCalledWith(125);
});

test('does not offer servings for an unknown product', () => {
  mockPortions = [{ name: '100g', gramWeight: 100 }];
  render(<Harness onChange={jest.fn()} productServingSize={100} />);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  expect(screen.getByText('3.5')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
  expect(
    screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }).getAttribute('aria-checked')
  ).toBe('true');
  expect(screen.queryByRole('radio', { name: 'food.foodDetails.servings' })).toBeNull();
});

test('keeps the existing selector hidden for callers that do not opt in', () => {
  render(<Harness onChange={jest.fn()} showUnitSelector={false} />);
  expect(screen.queryByRole('radio', { name: 'food.foodDetails.byGrams' })).toBeNull();
});

test('updates portion labels when the mass unit changes', () => {
  mockPortions = [{ name: 'Bowl', gramWeight: 100 }];
  render(<Harness onChange={jest.fn()} food={{} as Food} />);
  expect(screen.getByText('Bowl (100 g)')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  expect(screen.getByText('Bowl (3.5 oz)')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
  expect(screen.getByText('Bowl')).toBeTruthy();
});

test('preserves grams entered from an imperial default through unit switches and blur', () => {
  mockUnits = 'imperial';
  const onChange = jest.fn();
  render(<Harness onChange={onChange} />);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
  fireEvent.click(screen.getByText('100'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '30' } });
  fireEvent.blur(screen.getByRole('textbox'));
  expect(onChange).toHaveBeenLastCalledWith(30);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  fireEvent.click(screen.getByText(/1\.1/));
  fireEvent.blur(screen.getByRole('textbox'));
  expect(onChange).toHaveBeenLastCalledWith(30);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byGrams' }));
  expect(screen.getByText('30')).toBeTruthy();
});

test('formats weight-named portions in the selected mass unit and serving mode', () => {
  mockPortions = [{ name: '100g', gramWeight: 100 }];
  render(<Harness onChange={jest.fn()} food={{} as Food} />);
  expect(screen.getAllByText('100 g')).toHaveLength(1);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  expect(screen.getByText('100g (3.5 oz)')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.servings' }));
  expect(screen.getByText('× 100g')).toBeTruthy();
});

test('draft weight entry supports hundredths of a gram while preserving unit conversion', () => {
  const onChange = jest.fn();
  render(<Harness onChange={onChange} massFractionDigits={2} />);
  fireEvent.click(screen.getByText('100'));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '0.01' } });
  fireEvent.blur(screen.getByRole('textbox'));
  expect(onChange).toHaveBeenLastCalledWith(0.01);
  fireEvent.click(screen.getByRole('radio', { name: 'food.foodDetails.byOz' }));
  expect(onChange).toHaveBeenLastCalledWith(0.01);
});

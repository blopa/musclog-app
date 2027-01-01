import { parseLocalizedDecimalString } from 'platework/src/utils/localizedDecimalInput';

import {
  type FoodEditFields,
  foodEditFields,
  type FoodEditOptions,
  type FoodEditSource,
  foodEditUpdates,
  nutritionFieldStrings,
} from '@/utils/foodEditForm';

const KCAL_OPTIONS: FoodEditOptions = {
  decimalSeparator: '.',
  energyUnit: 'kcal',
  includeFiberInCarbs: true,
};

const baseFood: FoodEditSource = {
  name: 'Oats',
  brand: 'Mill',
  description: 'Rolled',
  barcode: '12345',
  imageUrl: 'file:///oats.jpg',
  isFavorite: false,
  calories: 130.4,
  protein: 0.333,
  carbs: 12.456,
  fat: 1.5,
  fiber: 2.25,
  micros: { sugar: 0.5, alcohol: 0, unknownKey: 7 } as FoodEditSource['micros'],
};

function edit(
  food: FoodEditSource,
  options: FoodEditOptions,
  change: (fields: FoodEditFields) => FoodEditFields
) {
  const initial = foodEditFields(food, options);
  return foodEditUpdates(
    food,
    initial,
    change({ ...initial, micronutrients: { ...initial.micronutrients } }),
    options
  );
}

describe('foodEditFields', () => {
  it('formats numbers with the decimal separator and no grouping', () => {
    const fields = foodEditFields(
      { ...baseFood, protein: 1234.5 },
      {
        ...KCAL_OPTIONS,
        decimalSeparator: ',',
      }
    );
    expect(fields.protein).toBe('1234,5');
    expect(parseLocalizedDecimalString(fields.protein, ',')).toBe(1234.5);
  });

  it('shows net carbs when fiber is not included in typed carbs', () => {
    const fields = foodEditFields(baseFood, { ...KCAL_OPTIONS, includeFiberInCarbs: false });
    expect(fields.carbs).toBe('10.21');
  });

  it('shows calories in kJ', () => {
    const fields = foodEditFields(baseFood, { ...KCAL_OPTIONS, energyUnit: 'kj' });
    expect(fields.calories).toBe('546');
  });

  it('keeps micronutrient strings for absent or non-finite keys blank', () => {
    const fields = foodEditFields(baseFood, KCAL_OPTIONS);
    expect(fields.micronutrients.sugar).toBe('0.5');
    expect(fields.micronutrients.polyFat).toBe('');
  });
});

describe('foodEditUpdates', () => {
  it.each([
    ['dot, total carbs', KCAL_OPTIONS],
    ['comma, total carbs', { ...KCAL_OPTIONS, decimalSeparator: ',' as const }],
    ['dot, net carbs', { ...KCAL_OPTIONS, includeFiberInCarbs: false }],
    [
      'comma kJ, net carbs',
      { decimalSeparator: ',' as const, energyUnit: 'kj' as const, includeFiberInCarbs: false },
    ],
  ])('returns no updates for an untouched form (%s)', (_label, options) => {
    expect(edit(baseFood, options, (f) => f)).toEqual({});
  });

  it('re-emits net carbs with the stored fiber when only fiber changes', () => {
    const updates = edit(baseFood, { ...KCAL_OPTIONS, includeFiberInCarbs: false }, (f) => ({
      ...f,
      fiber: '4',
    }));
    expect(updates).toEqual({ fiber: 4, carbs: 14.21 });
  });

  it('does not re-emit carbs when only fiber changes and typed carbs include fiber', () => {
    const updates = edit(baseFood, KCAL_OPTIONS, (f) => ({ ...f, fiber: '4' }));
    expect(updates).toEqual({ fiber: 4 });
  });

  it('stores kJ edits as kcal', () => {
    const options: FoodEditOptions = { ...KCAL_OPTIONS, energyUnit: 'kj' };
    const updates = edit(baseFood, options, (f) => ({ ...f, calories: '1000' }));
    expect(updates).toEqual({ calories: Math.round(1000 / 4.184) });
  });

  it('keeps the exact stored kcal when the kJ display value is unchanged', () => {
    const options: FoodEditOptions = { ...KCAL_OPTIONS, energyUnit: 'kj' };
    const updates = edit(baseFood, options, (f) => ({ ...f, calories: f.calories + '' }));
    expect(updates).toEqual({});
    const reTyped = edit(baseFood, options, (f) => ({ ...f, calories: '546', protein: '1' }));
    expect(reTyped).toEqual({ protein: 1 });
  });

  it('shows vitamins and minerals in their own unit and stores what is typed as grams', () => {
    const spinach = { ...baseFood, micros: { iron: 0.00271, vitaminK: 0.0004829, sodium: 0.079 } };
    const shown = foodEditFields(spinach, KCAL_OPTIONS).micronutrients;
    expect([shown.iron, shown.vitaminK, shown.sodium]).toEqual(['2.71', '482.9', '79']);

    const updates = edit(spinach, KCAL_OPTIONS, (f) => ({
      ...f,
      micronutrients: { ...f.micronutrients, vitaminD: '5', vitaminC: '28' },
    }));
    expect(updates.micros).toEqual({ ...spinach.micros, vitaminD: 0.000005, vitaminC: 0.028 });

    const withComma = edit(spinach, { ...KCAL_OPTIONS, decimalSeparator: ',' }, (f) => ({
      ...f,
      micronutrients: { ...f.micronutrients, vitaminC: '28,1' },
    }));
    expect(withComma.micros?.vitaminC).toBeCloseTo(0.0281, 10);
  });

  it('keeps micros with an unknown key and unchanged keys exact', () => {
    const updates = edit(baseFood, KCAL_OPTIONS, (f) => ({
      ...f,
      micronutrients: { ...f.micronutrients, alcohol: '3' },
    }));
    expect(updates.micros).toEqual({ sugar: 0.5, alcohol: 3, unknownKey: 7 });
  });

  it('removes a micro key when its field is blanked', () => {
    const updates = edit(baseFood, KCAL_OPTIONS, (f) => ({
      ...f,
      micronutrients: { ...f.micronutrients, sugar: '' },
    }));
    expect(updates.micros).toEqual({ alcohol: 0, unknownKey: 7 });
    expect(updates.micros).not.toHaveProperty('sugar');
  });

  it('emits null for cleared brand, description, barcode and image', () => {
    const updates = edit(baseFood, KCAL_OPTIONS, (f) => ({
      ...f,
      brand: '  ',
      description: '',
      barcode: '',
      imageUrl: '',
    }));
    expect(updates).toEqual({ brand: null, description: null, barcode: null, imageUrl: null });
  });

  it('emits only isFavorite when only the favorite changes', () => {
    expect(edit(baseFood, KCAL_OPTIONS, (f) => ({ ...f, isFavorite: true }))).toEqual({
      isFavorite: true,
    });
  });

  it('never emits an empty name', () => {
    expect(edit(baseFood, KCAL_OPTIONS, (f) => ({ ...f, foodName: '   ' }))).toEqual({});
    expect(edit(baseFood, KCAL_OPTIONS, (f) => ({ ...f, foodName: ' Porridge ' }))).toEqual({
      name: 'Porridge',
    });
  });

  it('parses a decimal-comma round trip', () => {
    const options: FoodEditOptions = { ...KCAL_OPTIONS, decimalSeparator: ',' };
    const food = { ...baseFood, protein: 1234.5 };
    const updates = edit(food, options, (f) => ({ ...f, fat: '0,75' }));
    expect(updates).toEqual({ fat: 0.75 });
  });
});

describe('nutritionFieldStrings', () => {
  it('leaves a missing value empty', () => {
    const fields = nutritionFieldStrings({ protein: 4 }, KCAL_OPTIONS);

    expect(fields.calories).toBe('');
    expect(fields.carbs).toBe('');
    expect(fields.fiber).toBe('');
    expect(fields.protein).toBe('4');
  });
});

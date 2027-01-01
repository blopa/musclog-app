import { labelFoodFields } from '@/utils/liveLabelFields';
import type { CheckedLabel } from '@/utils/liveLabel';

const CHECKED = {
  kcal: 365,
  protein: 12,
  carbs: 61,
  fat: 6.4,
  fiber: 6.7,
  grams: 100,
} as unknown as CheckedLabel;

const options = {
  includeFiberInCarbs: false,
  decimalSeparator: '.' as const,
  energyUnit: 'kcal' as const,
};

describe('labelFoodFields', () => {
  it('maps a checked per-100 g reading, excluding fibre from carbs when the label does', () => {
    const fields = labelFoodFields({ values: CHECKED, checked: CHECKED }, options);

    expect(fields.calories).toBe('365');
    expect(fields.protein).toBe('12');
    expect(fields.fat).toBe('6.4');
    expect(fields.fiber).toBe('6.7');
    expect(fields.carbs).toBe('61');
  });

  it('includes fibre in carbs when the setting asks for it', () => {
    const fields = labelFoodFields(
      { values: CHECKED, checked: CHECKED },
      { ...options, includeFiberInCarbs: true }
    );

    expect(fields.carbs).toBe('67.7');
  });

  it('writes a comma decimal separator', () => {
    const fields = labelFoodFields(
      { values: CHECKED, checked: CHECKED },
      { ...options, decimalSeparator: ',' }
    );

    expect(fields.fat).toBe('6,4');
  });

  it('doubles a reading given for 50 g to per 100 g', () => {
    const fifty = { ...CHECKED, grams: 50 } as unknown as CheckedLabel;
    const fields = labelFoodFields({ values: fifty, checked: fifty }, options);

    expect(fields.calories).toBe('730');
    expect(fields.protein).toBe('24');
  });

  it('fills a per serving reading as per serving, with the figures as printed', () => {
    const fields = labelFoodFields(
      { values: CHECKED, checked: CHECKED, isPerServing: true },
      options
    );

    expect(fields.nutritionBasis).toBe('per_serving');
    expect(fields.calories).toBe('365');
  });

  it('leaves the basis alone for a per 100 g reading', () => {
    const fields = labelFoodFields({ values: CHECKED, checked: CHECKED }, options);

    expect(fields.nutritionBasis).toBeUndefined();
  });

  it('shows calories in kJ when the energy unit is kJ', () => {
    const fields = labelFoodFields(
      { values: CHECKED, checked: CHECKED },
      { ...options, energyUnit: 'kj' }
    );

    expect(fields.calories).toBe('1527');
  });

  it('leaves unread fields empty for an unchecked reading', () => {
    const fields = labelFoodFields({ values: { fat: 6.4 } }, options);

    expect(fields.fat).toBe('6.4');
    expect(fields.calories).toBe('');
    expect(fields.protein).toBe('');
    expect(fields.carbs).toBe('');
    expect(fields.fiber).toBe('');
  });

  it('puts saturated fat, sugar and sodium into micronutrients in the shown unit', () => {
    const rich = {
      ...CHECKED,
      saturatedFat: 2.5,
      sugar: 30,
      sodiumMg: 400,
    } as unknown as CheckedLabel;
    const fields = labelFoodFields({ values: rich, checked: rich }, options);

    expect(fields.micronutrients).toMatchObject({
      saturatedFat: '2.5',
      sugar: '30',
      sodium: '400',
    });
  });

  it('keeps micronutrients to three decimals', () => {
    const fat = { ...CHECKED, saturatedFat: 2.125 } as unknown as CheckedLabel;
    const fields = labelFoodFields({ values: fat, checked: fat }, options);

    expect(fields.micronutrients).toMatchObject({ saturatedFat: '2.125' });
  });
});

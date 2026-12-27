import {
  medianMicros,
  plausibleMicrosPer100g,
  readEstimatedMicros,
  withPlausibleMicros,
} from '../aiMicros';

const reply = (extra: Record<string, unknown> = {}) => ({
  name: 'Lasagne',
  grams: 200,
  kcal: 300,
  protein: 16,
  carbs: 30,
  fat: 12,
  ...extra,
});

describe('readEstimatedMicros', () => {
  it('turns the amounts of a portion into grams per 100 g and drops the reply fields', () => {
    expect(
      readEstimatedMicros(reply({ saturatedFat: 6, sugar: 5, sodiumMg: 800, potassiumMg: 500 }))
    ).toEqual({
      ...reply(),
      microsPer100g: { saturatedFat: 3, sugar: 2.5, sodium: 0.4, potassium: 0.25 },
    });
  });

  it('keeps a stated zero and leaves out what was not stated', () => {
    expect(readEstimatedMicros(reply({ sugar: 0, sodiumMg: null }))).toEqual({
      ...reply(),
      microsPer100g: { sugar: 0 },
    });
  });

  it('returns a reply without the extra nutrients unchanged', () => {
    expect(readEstimatedMicros(reply())).toEqual(reply());
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, '800'])('does not trust %p', (sodiumMg) => {
    expect(readEstimatedMicros(reply({ sodiumMg }))).toEqual(reply());
  });

  it('ignores the placeholder zeros of an ingredient claimed from the database', () => {
    const claimed = { ...reply(), kcal: 0, protein: 0, carbs: 0, fat: 0, foodId: '12' };

    expect(
      readEstimatedMicros({
        ...claimed,
        saturatedFat: 0,
        sugar: 0,
        sodiumMg: 0,
        potassiumMg: 0,
      })
    ).toEqual(claimed);
  });

  it('reads the sodium of salt, which has no energy', () => {
    const salt = { name: 'Salt', grams: 2, kcal: 0, protein: 0, carbs: 0, fat: 0 };

    expect(readEstimatedMicros({ ...salt, sodiumMg: 786 })).toMatchObject({
      microsPer100g: { sodium: 39.3 },
    });
  });
});

describe('plausibleMicrosPer100g', () => {
  it('caps small overshoots against fat/carbs and drops impossible amounts', () => {
    expect(
      plausibleMicrosPer100g(
        { saturatedFat: 12.5, sugar: 31, sodium: 60, potassium: 0.3 },
        { fat: 12, carbs: 30 }
      )
    ).toEqual({
      saturatedFat: 12,
      sugar: 30,
      potassium: 0.3,
    });
  });

  it('returns undefined when no plausible micronutrients remain', () => {
    expect(plausibleMicrosPer100g({ sodium: 60 }, { fat: 10, carbs: 10 })).toBeUndefined();
  });
});

describe('withPlausibleMicros', () => {
  const food = (microsPer100g: object) => ({ ...reply({ grams: 100 }), microsPer100g });

  it('caps a small overshoot at the fat and the carbs it is part of', () => {
    expect(withPlausibleMicros(food({ saturatedFat: 12.5, sugar: 31 })).microsPer100g).toEqual({
      saturatedFat: 12,
      sugar: 30,
    });
  });

  it('makes an impossible amount unknown and keeps the others', () => {
    expect(
      withPlausibleMicros(food({ saturatedFat: 40, sugar: 90, sodium: 60, potassium: 0.3 }))
        .microsPer100g
    ).toEqual({ potassium: 0.3 });
  });

  it('drops the whole field when nothing is left', () => {
    expect(withPlausibleMicros(food({ sodium: 60 }))).not.toHaveProperty('microsPer100g');
  });
});

describe('medianMicros', () => {
  it('takes each median over the readings that stated it', () => {
    expect(medianMicros([{ sodium: 0.2, sugar: 4 }, { sodium: 0.6 }, undefined])).toEqual({
      sodium: 0.4,
      sugar: 4,
    });
  });

  it('knows nothing when no reading does', () => {
    expect(medianMicros([undefined, {}])).toBeUndefined();
  });
});

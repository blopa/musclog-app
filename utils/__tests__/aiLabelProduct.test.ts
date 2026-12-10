import { macroEstimateToAiLabelProduct } from '../aiLabelProduct';
import { parsePlainNutrimentsNutritionPer100g } from '../externalFoodProduct';
import type { MacroEstimate } from '../coachAI';

const reviewed = (reading: MacroEstimate) =>
  parsePlainNutrimentsNutritionPer100g(macroEstimateToAiLabelProduct(reading));

describe('macroEstimateToAiLabelProduct', () => {
  it('adds the fiber to the net carbs of a label that leaves it out', () => {
    expect(
      reviewed({ name: 'Muesli', kcal: 184, protein: 5, carbs: 30, fat: 4, fiber: 4, grams: 50 })
    ).toMatchObject({ calories: 368, protein: 10, carbs: 68, fat: 8, fiber: 8 });
  });

  it('keeps the carbs of a label whose carbs already include fiber', () => {
    expect(
      reviewed({ name: 'Granola', kcal: 368, protein: 10, carbs: 68, fat: 8, fiber: 8, grams: 100 })
    ).toMatchObject({ calories: 368, carbs: 68, fiber: 8 });
  });

  it('reads an energy figure copied from a kilojoule-only label as kilojoules', () => {
    const result = reviewed({
      name: 'Muesli',
      kcal: 1540,
      protein: 10,
      carbs: 60,
      fat: 8,
      fiber: 8,
      grams: 100,
    });

    expect(result.calories).toBeCloseTo(1540 / 4.184, 5);
    expect(result.carbs).toBe(68);
  });

  it('converts kilojoules on a small serving too', () => {
    const result = reviewed({
      name: 'Cracker',
      kcal: 261,
      protein: 1.5,
      carbs: 10.5,
      fat: 1.5,
      fiber: 0.45,
      grams: 15,
    });

    expect(result.calories).toBeCloseTo(((261 / 15) * 100) / 4.184, 5);
  });

  it('leaves an energy figure that fits the macros neither way as it was read', () => {
    expect(
      reviewed({ name: 'Wine', kcal: 350, protein: 0.1, carbs: 2.6, fat: 0, fiber: 0, grams: 100 })
        .calories
    ).toBe(350);
  });

  it('leaves a figure too small to tell apart as it was read', () => {
    expect(
      reviewed({ name: 'Diet cola', kcal: 4, protein: 0, carbs: 0.2, fat: 0, fiber: 0, grams: 100 })
        .calories
    ).toBe(4);
  });

  it('reads a reply without fiber as no fiber', () => {
    expect(
      reviewed({
        name: 'Muesli',
        kcal: 184,
        protein: 5,
        carbs: 30,
        fat: 4,
        grams: 50,
      } as unknown as MacroEstimate)
    ).toMatchObject({ carbs: 60, fiber: 0 });
  });
});

describe('macroEstimateToAiLabelProduct energy unit asked for', () => {
  const muesli: MacroEstimate = {
    name: 'Muesli',
    kcal: 368 / 4.184,
    protein: 10,
    carbs: 60,
    fat: 8,
    fiber: 8,
    grams: 100,
  };

  it('reads a kilocalorie figure given when kilojoules were asked for as kilocalories', () => {
    const result = parsePlainNutrimentsNutritionPer100g(
      macroEstimateToAiLabelProduct(muesli, 'kj')
    );

    expect(result).toMatchObject({ calories: 368, carbs: 68 });
    expect(result.calories).toBeCloseTo(368, 5);
    expect(result.carbs).toBe(68);
  });

  it('tries only the other unit', () => {
    const result = parsePlainNutrimentsNutritionPer100g(
      macroEstimateToAiLabelProduct(muesli, 'kcal')
    );

    expect(result.calories).toBeCloseTo(368 / 4.184, 5);
  });
});

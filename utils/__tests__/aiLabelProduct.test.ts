import { macroEstimateToAiLabelProduct } from '../aiLabelProduct';
import { parsePlainNutrimentsNutritionPer100g } from '../externalFoodProduct';

const scanned = {
  name: 'Muesli',
  kcal: 200,
  protein: 5,
  carbs: 30,
  fat: 5,
  fiber: 4,
  grams: 50,
};

const reviewed = (result: typeof scanned) =>
  parsePlainNutrimentsNutritionPer100g(macroEstimateToAiLabelProduct(result));

describe('macroEstimateToAiLabelProduct', () => {
  it('keeps the scanned fiber and stores carbs with the fiber included', () => {
    expect(reviewed(scanned)).toMatchObject({
      calories: 400,
      protein: 10,
      carbs: 68,
      fat: 10,
      fiber: 8,
    });
  });

  it('reads a reply without fiber as no fiber', () => {
    const withoutFiber = { ...scanned, fiber: undefined as unknown as number };

    expect(reviewed(withoutFiber)).toMatchObject({ carbs: 60, fiber: 0 });
  });
});

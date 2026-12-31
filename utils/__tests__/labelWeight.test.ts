import type { PrintedEnergy } from '@/utils/labelEnergy';
import { columnWeights, printsOnlyServings } from '@/utils/labelWeight';

const kcal = (value: number): PrintedEnergy => ({ kcal: value, unit: 'kcal' });

describe('columnWeights', () => {
  it('gives each column the weight of its own per-portion column', () => {
    const weight = columnWeights('per 100 g / per 30 g', [kcal(400), kcal(120)]);

    expect(weight(400, 0)).toEqual({ grams: 100, isPerServing: false });
    expect(weight(120, 1)).toEqual({ grams: 30, isPerServing: false });
  });

  it('uses 100 g for a per-100 g label even when a net weight is printed', () => {
    const weight = columnWeights('per 100 g\nnet 250 g', [kcal(400)]);

    expect(weight(400, 0)).toEqual({ grams: 100, isPerServing: false });
  });

  it('uses the serving weight printed after a serving word', () => {
    const weight = columnWeights('Serving size 2/3 cup (55g)', [kcal(400)]);

    expect(weight(400, 0)).toEqual({ grams: 55, isPerServing: false });
    expect(weight(120, 1)).toEqual({ grams: 55, isPerServing: false });
  });

  it('falls back to 100 g when the label names no amount and no serving', () => {
    expect(columnWeights('Fat 2 g', [kcal(400)])(400, 0)).toEqual({
      grams: 100,
      isPerServing: false,
    });
  });

  it('reads a decimal comma in the serving weight', () => {
    const weight = columnWeights('por 100 g por porción 12,5 g', [kcal(400), kcal(50)]);

    expect(weight(50, 1).grams).toBe(12.5);
  });

  it('says a label with servings and no readable serving weight is per serving', () => {
    const weight = columnWeights('Nutrition Facts\nServing size 3/4 cup (1709)', [kcal(90)]);

    expect(weight(90, 0)).toEqual({ grams: 100, isPerServing: true });
  });

  it('says a second column it cannot weigh is per serving, and the first one is not', () => {
    const weight = columnWeights('per 100 g per porzione', [kcal(434), kcal(117)]);

    expect(weight(434, 0)).toEqual({ grams: 100, isPerServing: false });
    expect(weight(117, 1)).toEqual({ grams: 100, isPerServing: true });
  });

  it('keeps a second column as 100 g when no other energy is printed', () => {
    const weight = columnWeights('per 100 g', [kcal(400)]);

    expect(weight(400, 1)).toEqual({ grams: 100, isPerServing: false });
  });
});

describe('printsOnlyServings', () => {
  it('is true for a label that names servings and no 100 g', () => {
    expect(printsOnlyServings('Nutrition Facts\nServing size 1 cup')).toBe(true);
  });

  it('is false for a label with a 100 g column', () => {
    expect(printsOnlyServings('per 100 g per serving')).toBe(false);
  });
});

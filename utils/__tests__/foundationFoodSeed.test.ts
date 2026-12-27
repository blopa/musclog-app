import commonFoundationFoods from '@/data/common_foundation_foods.json';
import usdaFoundationFoods from '@/data/usda_foundation_foods.json';
import { parseFoundationFoodSeed, repairUsdaSeedMicros } from '@/utils/foundationFoodSeed';

const usdaRow = (name: string) => usdaFoundationFoods.find((row) => row.name === name)!;

const usda = (name: string) => parseFoundationFoodSeed(usdaRow(name), 'usda').micros;

describe('parseFoundationFoodSeed', () => {
  it('reads the USDA vitamin C and magnesium milligrams as grams', () => {
    expect(usda('Kiwifruit').vitaminC).toBeCloseTo(0.0973, 10);
    expect(usda('Chia Seeds').magnesium).toBeCloseTo(0.4, 10);
  });

  it('reads the USDA vitamin D international units as grams', () => {
    expect(usda('Milk').vitaminD).toBeCloseTo(0.00000105, 14);
  });

  it('keeps USDA sodium in grams and leaves out what a row does not state', () => {
    const micros = usda('Milk');

    expect(micros.sodium).toBe(0.05);
    expect(micros).not.toHaveProperty('sugar');
    expect(micros).not.toHaveProperty('magnesium');
  });

  it('keeps the common values, which are already grams', () => {
    const row = commonFoundationFoods.find((food) => food.name === 'Smoothie Bowl')!;

    expect(parseFoundationFoodSeed(row, 'common').micros).toMatchObject({
      magnesium: Number(row.magnesium),
      vitaminC: Number(row.vitamin_c),
    });
  });
});

describe('repairUsdaSeedMicros', () => {
  it('converts raw seed units to grams and removes unstated zeros', () => {
    const repaired = repairUsdaSeedMicros(
      { magnesium: 400, sugar: 0, sodium: 0.05 },
      usdaRow('Chia Seeds')
    );

    expect(repaired?.magnesium).toBeCloseTo(0.4, 10);
    expect(repaired).not.toHaveProperty('sugar');
    expect(repaired?.sodium).toBe(0.05);
  });

  it('returns undefined when already converted or user-edited', () => {
    expect(repairUsdaSeedMicros({ vitaminC: 0.0973 }, usdaRow('Kiwifruit'))).toBeUndefined();
    expect(repairUsdaSeedMicros({ vitaminC: 0.09 }, usdaRow('Kiwifruit'))).toBeUndefined();
  });
});

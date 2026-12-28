import cnfFoodTable from '@/data/cnfFoodTable.json';
import commonFoods from '@/data/common_foundation_foods.json';
import usdaFoods from '@/data/usda_foundation_foods.json';
import {
  cnfFieldForCode,
  cnfMicrosFromNutrition,
  cnfNutritionFromValues,
} from '@/utils/cnf/cnfNutrients';
import { CORE_MICRO_KEYS, MICRO_UNIT_META } from '@/utils/dietQuality/targets';
import { parseFoundationFoodSeed } from '@/utils/foundationFoodSeed';
import { dropImpossibleMicros, microCeilingGrams } from '@/utils/microCeilings';
import { MICRO_DISPLAY_UNIT, microFromGrams, microToGrams } from '@/utils/nutrientUnits';

describe('micronutrient units', () => {
  it('converts between stored grams and the unit a person reads', () => {
    expect(microToGrams('iron', 2.71)).toBe(0.00271);
    expect(microFromGrams('iron', 0.00271)).toBeCloseTo(2.71, 10);
    expect(microToGrams('vitaminD', 5)).toBe(0.000005);
    expect(microToGrams('sugar', 12)).toBe(12);
  });

  it('agrees with the units the diet balance shows', () => {
    for (const key of CORE_MICRO_KEYS) {
      expect(MICRO_DISPLAY_UNIT[key]).toBe(MICRO_UNIT_META[key].unit);
      expect(microToGrams(key, 1)).toBeCloseTo(MICRO_UNIT_META[key].gramsPerUnit, 15);
    }
  });
});

describe('dropImpossibleMicros', () => {
  it('drops values no food can hold and keeps the rest', () => {
    expect(dropImpossibleMicros({ zinc: 0.32, iron: 0.002, sugar: 40, mystery: 7 })).toEqual({
      iron: 0.002,
      sugar: 40,
      mystery: 7,
    });
    expect(microCeilingGrams('mystery')).toBeUndefined();
  });

  it('keeps every value the food data shipped with the app states', () => {
    const fields = cnfFoodTable.nutrients.map(cnfFieldForCode);
    const tableRows: (number | null)[][] = Object.values(cnfFoodTable.foods);
    const stated = [
      ...tableRows.map((values) => cnfMicrosFromNutrition(cnfNutritionFromValues(values, fields))),
      ...usdaFoods.map((row) => parseFoundationFoodSeed(row, 'usda').micros),
      ...commonFoods.map((row) => parseFoundationFoodSeed(row, 'common').micros),
    ];

    for (const micros of stated) {
      expect(dropImpossibleMicros(micros)).toEqual(micros);
    }
  });
});

import '@/database/services/__tests__/cycleTestSetup';

import type Food from '@/database/models/Food';
import { FoodService } from '@/database/services/FoodService';
import type { CnfProduct } from '@/utils/cnf/cnfTypes';

const apple = (overrides: Partial<CnfProduct> = {}): CnfProduct => ({
  source: 'cnf',
  foodCode: 7215,
  name: 'Apple, Granny Smith, raw, with skin',
  groupName: 'Fruits',
  comment: '',
  nutrition: { calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4 },
  measures: [
    { name: '1 small', gramWeight: 144 },
    { name: '1 medium', gramWeight: 167 },
    { name: '100 g', gramWeight: 100 },
  ],
  ...overrides,
});

const nutrition = {
  calories: 52,
  protein: 0.3,
  carbs: 13.8,
  fat: 0.2,
  fiber: 2.4,
  micros: { transFat: 0, sugar: undefined },
  isFavorite: false,
};

describe('FoodService.createFromCnfProduct', () => {
  it('saves the CNF identity, per-100 g basis, macros and micronutrients', async () => {
    await FoodService.createFromCnfProduct(apple(), nutrition);

    const food = await FoodService.getFoodByExternalId('cnf:7215');

    expect(food).not.toBeNull();
    expect(food?.externalId).toBe('cnf:7215');
    expect(food?.source).toBe('cnf');
    expect(food?.nutritionBasis).toBe('per_100g');
    expect(food?.brand).toBe('Fruits');
    expect(food?.calories).toBe(52);
    expect(food?.protein).toBe(0.3);
    expect(food?.carbs).toBe(13.8);
    expect(food?.fat).toBe(0.2);
    expect(food?.fiber).toBe(2.4);
    expect(food?.micros).toMatchObject({ transFat: 0 });
    const storedMicros = JSON.parse(String(food?._raw.micros_json));
    expect(storedMicros).toEqual({ transFat: 0 });
  });

  it('keeps the 100 g portion as default and adds each non-100 g measure as a private portion', async () => {
    const saved = await FoodService.createFromCnfProduct(apple(), nutrition);

    const portions = await saved.getPortionsAsync();
    const names = portions.map((portion) => `${portion.name}:${portion.gramWeight}`).sort();
    expect(names).toEqual(['1 medium:167', '1 small:144', '100g:100']);

    const measures = portions.filter((portion) => portion.name !== '100g');
    expect(measures.every((portion) => portion.scope === 'private')).toBe(true);
    expect(measures.every((portion) => portion.ownerId === saved.id)).toBe(true);

    const defaultPortion = await saved.getDefaultPortionAsync();
    expect(defaultPortion?.name).toBe('100g');
    expect(defaultPortion?.gramWeight).toBe(100);
  });

  it('reuses one global 100 g portion across CNF foods but gives each its own measures', async () => {
    const first = await FoodService.createFromCnfProduct(apple(), nutrition);
    const second = await FoodService.createFromCnfProduct(
      apple({
        foodCode: 7216,
        name: 'Apple, Red Delicious, raw',
        measures: [{ name: '1 large', gramWeight: 223 }],
      }),
      nutrition
    );

    const firstDefault = await first.getDefaultPortionAsync();
    const secondDefault = await second.getDefaultPortionAsync();
    expect(secondDefault?.id).toBe(firstDefault?.id);

    const secondPortions = await second.getPortionsAsync();
    expect(secondPortions.map((portion) => portion.name).sort()).toEqual(['1 large', '100g']);

    const firstMeasures = (await first.getPortionsAsync()).filter((p) => p.name !== '100g');
    expect(firstMeasures.map((p) => p.name).sort()).toEqual(['1 medium', '1 small']);
  });

  it('is not found by its external id once deleted', async () => {
    const saved: Food = await FoodService.createFromCnfProduct(apple(), nutrition);
    expect(await FoodService.getFoodByExternalId('cnf:7215')).not.toBeNull();

    await saved.markAsDeleted();

    await expect(FoodService.getFoodByExternalId('cnf:7215')).resolves.toBeNull();
  });
});

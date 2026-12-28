import { nutritionRules } from '@/utils/rules/nutrition';

import {
  ESTIMATED_NUTRIENT_KEYS,
  getNutrientEstimatePrompt,
  getNutrientEstimateSchema,
  lacksNutrients,
  nutrientWireKey,
  readNutrientEstimate,
  sameFoodKey,
  withEstimatedNutrients,
} from '../nutrientEstimate';

const orange = {
  name: 'Orange',
  calories: 47.2,
  protein: 0.94,
  carbs: 11.8,
  fat: 0.12,
  fiber: 2.4,
};

type ItemSchema = { properties: Record<string, { description: string }>; required: string[] };
const itemOf = (schema: object): ItemSchema =>
  (schema as { properties: { foods: { items: ItemSchema } } }).properties.foods.items;

describe('the nutrient request', () => {
  it('asks for every nutrient the diet score reads, each with its unit in the name', () => {
    expect(ESTIMATED_NUTRIENT_KEYS).toHaveLength(15);
    expect(ESTIMATED_NUTRIENT_KEYS.map(nutrientWireKey)).toEqual(
      expect.arrayContaining(['saturatedFatG', 'sugarG', 'sodiumMg', 'calciumMg', 'vitaminDMcg'])
    );
  });

  it('sends the food with its macros per 100 g', () => {
    const prompt = getNutrientEstimatePrompt([orange]);

    expect(prompt).toContain(
      '[{"name":"Orange","kcal":47,"protein":0.9,"carbs":11.8,"fat":0.1,"fiber":2.4}]'
    );
  });

  it('requires every nutrient, except from a server that does not enforce a schema', () => {
    const { properties, required } = itemOf(getNutrientEstimateSchema('openai'));

    expect(required).toEqual(Object.keys(properties));
    expect(itemOf(getNutrientEstimateSchema('optional')).required).toEqual(['name']);
  });
});

describe('readNutrientEstimate', () => {
  it('turns milligrams and micrograms into grams', () => {
    const micros = readNutrientEstimate(
      { sugarG: 9.4, sodiumMg: 1, vitaminCMg: 53, vitaminAMcg: 11 },
      orange
    );

    expect(micros?.sugar).toBeCloseTo(9.4);
    expect(micros?.sodium).toBeCloseTo(0.001);
    expect(micros?.vitaminC).toBeCloseTo(0.053);
    expect(micros?.vitaminA).toBeCloseTo(0.000011);
  });

  it('keeps a stated zero and leaves out what is missing or not a number', () => {
    expect(
      readNutrientEstimate({ calciumMg: 40, vitaminB12Mcg: 0, ironMg: '3', zincMg: -1 }, orange)
    ).toEqual({ calcium: 0.04, vitaminB12: 0 });
  });

  it('is no answer when it claims a food with no vitamin or mineral at all', () => {
    const zeros = Object.fromEntries(
      ESTIMATED_NUTRIENT_KEYS.map((key) => [nutrientWireKey(key), 0])
    );

    expect(readNutrientEstimate({ ...zeros, sugarG: 9, sodiumMg: 5 }, orange)).toBeUndefined();
  });
});

describe('lacksNutrients', () => {
  const known = (count: number) =>
    Object.fromEntries(ESTIMATED_NUTRIENT_KEYS.slice(0, count).map((key) => [key, 0]));

  it('is true below the known share and counts a stated zero as known', () => {
    const enough = Math.ceil(
      ESTIMATED_NUTRIENT_KEYS.length * nutritionRules.nutrientEstimates.minKnownShare
    );

    expect(lacksNutrients(undefined)).toBe(true);
    expect(lacksNutrients(known(enough - 1))).toBe(true);
    expect(lacksNutrients(known(enough))).toBe(false);
  });
});

it('never replaces a stated nutrient, zero included, with an estimate', () => {
  expect(withEstimatedNutrients({ sugar: 0, iron: undefined }, { sugar: 5, iron: 0.001 })).toEqual({
    sugar: 0,
    iron: 0.001,
  });
});

it('treats two estimates of one food as the same only when name and macros agree', () => {
  expect(sameFoodKey({ ...orange, name: ' ORANGE ' })).toBe(sameFoodKey(orange));
  expect(sameFoodKey({ ...orange, fat: 9 })).not.toBe(sameFoodKey(orange));
});

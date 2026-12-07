import type NutritionLog from '@/database/models/NutritionLog';
import { OPEN_LINK_SUGGESTED_MAX_CHARS } from '@/utils/openLink';
import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
} from '@/utils/share/shareEnvelope';

import { buildFoodShareEnvelope } from '../buildFoodShare';
import { buildLoggedMealShareEnvelope } from '../buildLoggedMealShare';
import { buildMealShareEnvelope } from '../buildMealShare';
import { buildShareLink } from '../buildShareLink';

jest.mock('../buildFoodShare', () => ({ buildFoodShareEnvelope: jest.fn() }));
jest.mock('../buildMealShare', () => ({ buildMealShareEnvelope: jest.fn() }));
jest.mock('../buildLoggedMealShare', () => ({ buildLoggedMealShareEnvelope: jest.fn() }));

const foodShare = (description = 'Oats'): FoodShareEnvelope =>
  ({
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    createdAtMs: 1_754_000_000_000,
    kind: 'food',
    kindVersion: 1,
    records: {
      food_food_portions: [],
      food_portions: [],
      foods: [{ description, id: 'food-1', name: 'Oats' }],
    },
    rootId: 'food-1',
    rootTable: 'foods',
  }) as unknown as FoodShareEnvelope;

const mealShare = (): MealShareEnvelope =>
  ({
    _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
    createdAtMs: 1_754_000_000_000,
    kind: 'meal',
    kindVersion: 1,
    records: {
      food_food_portions: [],
      food_portions: [],
      foods: [{ id: 'food-1', name: 'Rice' }],
      meal_food_portions: [],
      meal_foods: [{ amount: 100, food_id: 'food-1', id: 'meal-food-1', meal_id: 'meal-1' }],
      meals: [{ id: 'meal-1', name: 'Rice bowl' }],
    },
    rootId: 'meal-1',
    rootTable: 'meals',
    summary: {
      hasImage: false,
      ingredients: [{ amount: 100, calories: 130, name: 'Rice', unit: 'g' }],
      name: 'Rice bowl',
      nutritionBasis: 'per_recipe',
      totals: { calories: 130, carbs: 28, fat: 0.3, fiber: 0.4, protein: 2.7 },
    },
  }) as unknown as MealShareEnvelope;

function seededText(length: number): string {
  let seed = 7;
  let text = '';
  for (let index = 0; index < length; index += 1) {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    text += String.fromCharCode(33 + (seed % 90));
  }
  return text;
}

describe('buildShareLink', () => {
  const buildFood = buildFoodShareEnvelope as jest.Mock;
  const buildMeal = buildMealShareEnvelope as jest.Mock;
  const buildLogged = buildLoggedMealShareEnvelope as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    buildFood.mockResolvedValue({ envelope: foodShare() });
    buildMeal.mockResolvedValue({ envelope: mealShare() });
    buildLogged.mockResolvedValue({ envelope: mealShare() });
  });

  it('builds a food link without its photo', async () => {
    const link = await buildShareLink({ foodId: 'food-1', kind: 'food' });

    expect(buildFood).toHaveBeenCalledWith('food-1', { includeImage: false });
    expect(link?.envelope).toEqual(foodShare());
    expect(link?.url.startsWith('https://musclog.app/open#share=z1.')).toBe(true);
  });

  it('builds a saved meal link without its photo', async () => {
    const link = await buildShareLink({ kind: 'meal', mealId: 'meal-1' });

    expect(buildMeal).toHaveBeenCalledWith('meal-1', { includeImage: false });
    expect(link?.envelope).toEqual(mealShare());
    expect(link?.url.startsWith('https://musclog.app/open#share=z1.')).toBe(true);
  });

  it('builds a logged meal link from its logs and name', async () => {
    const logs = [{ id: 'log-1' }] as unknown as NutritionLog[];
    const link = await buildShareLink({ kind: 'loggedMeal', logs, name: 'Lunch' });

    expect(buildLogged).toHaveBeenCalledWith(logs, { name: 'Lunch' });
    expect(link?.url.startsWith('https://musclog.app/open#share=z1.')).toBe(true);
  });

  it('returns null when the link would be too long to suggest', async () => {
    buildFood.mockResolvedValue({ envelope: foodShare(seededText(40_000)) });

    const link = await buildShareLink({ foodId: 'food-1', kind: 'food' });

    expect(link).toBeNull();
    expect(OPEN_LINK_SUGGESTED_MAX_CHARS).toBeLessThan(40_000);
  });
});

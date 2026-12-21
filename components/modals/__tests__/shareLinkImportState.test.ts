import enUsFood from '@/lang/locales/en-us/food.json';
import {
  SHARE_LINK_FAILURE_KEYS,
  screenForEnvelope,
  screenForError,
} from '@/components/modals/shareLinkImportState';
import {
  type FoodShareEnvelope,
  type MealShareEnvelope,
  MUSCLOG_SHARE_ENVELOPE_VERSION,
  MusclogShareError,
  type MusclogShareErrorCode,
  type NutritionDayShareEnvelope,
} from '@/utils/share/shareEnvelope';

const mealEnvelope: MealShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: 1_754_000_000_000,
  kind: 'meal',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [],
    meal_food_portions: [],
    meal_foods: [],
    meals: [{ id: 'meal-1', name: 'Rice bowl' }],
  },
  rootId: 'meal-1',
  rootTable: 'meals',
  summary: {
    hasImage: false,
    ingredients: [],
    name: 'Rice bowl',
    nutritionBasis: 'per_recipe',
    totals: { calories: 130, carbs: 28, fat: 0.3, fiber: 0.4, protein: 2.7 },
  },
};

const foodEnvelope: FoodShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: 1_754_000_000_000,
  kind: 'food',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [{ id: 'food-1', name: 'Whey' }],
  },
  rootId: 'food-1',
  rootTable: 'foods',
  summary: {
    hasImage: false,
    name: 'Whey',
    nutrients: { calories: 380, carbs: 6, fat: 7, fiber: 0, protein: 76 },
    nutritionBasis: 'per_100g',
    portions: [],
  },
};

const dayEnvelope: NutritionDayShareEnvelope = {
  _musclogShare: MUSCLOG_SHARE_ENVELOPE_VERSION,
  createdAtMs: 1_754_000_000_000,
  kind: 'nutritionDay',
  kindVersion: 1,
  records: {
    food_food_portions: [],
    food_portions: [],
    foods: [],
    nutrition_logs: [],
  },
  summary: {
    dayKey: '2026-08-14',
    entries: [],
    totals: { calories: 0, carbs: 0, fat: 0, fiber: 0, protein: 0 },
  },
};

function lookUp(path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) =>
        node !== null && typeof node === 'object'
          ? (node as Record<string, unknown>)[key]
          : undefined,
      enUsFood
    );
}

describe('screenForEnvelope', () => {
  it('shows a meal share as ready', () => {
    expect(screenForEnvelope(mealEnvelope)).toEqual({ kind: 'ready', envelope: mealEnvelope });
  });

  it('shows a food share as ready', () => {
    expect(screenForEnvelope(foodEnvelope)).toEqual({ kind: 'ready', envelope: foodEnvelope });
  });

  it('refuses a nutrition day share delivered by link', () => {
    expect(screenForEnvelope(dayEnvelope)).toEqual({ kind: 'failed', failure: 'dayByLink' });
  });
});

describe('screenForError', () => {
  it.each<MusclogShareErrorCode>([
    'unsupported-envelope',
    'unsupported-kind',
    'unsupported-kind-version',
  ])('reports a %s error as a share from a newer build', (code) => {
    expect(screenForError(new MusclogShareError(code, 'newer'))).toEqual({
      kind: 'failed',
      failure: 'tooNew',
    });
  });

  it.each<MusclogShareErrorCode>(['malformed', 'too-large', 'not-a-share'])(
    'reports a %s error as damaged',
    (code) => {
      expect(screenForError(new MusclogShareError(code, 'broken'))).toEqual({
        kind: 'failed',
        failure: 'damaged',
      });
    }
  );

  it('reports a plain Error as damaged', () => {
    expect(screenForError(new Error('boom'))).toEqual({ kind: 'failed', failure: 'damaged' });
  });
});

describe('SHARE_LINK_FAILURE_KEYS', () => {
  it.each(Object.entries(SHARE_LINK_FAILURE_KEYS))(
    '%s resolves to a string in en-us food.json',
    (_, key) => {
      expect(typeof lookUp(key)).toBe('string');
    }
  );
});

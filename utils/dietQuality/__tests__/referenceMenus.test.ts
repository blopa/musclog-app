import { type DietQualityRules, nutritionRules } from '@/utils/rules/nutrition';

import { evaluateDietQualityWindow } from '../scoreDietQuality';
import { CORE_MICRO_KEYS, resolveMicroTargets } from '../targets';
import type { DietQualityFoodEntry, DietQualityProfile } from '../types';

const PROFILE: DietQualityProfile = {
  gender: 'male',
  ageYears: 30,
  proteinReferenceWeightKg: 75,
};

function scaleMicros(
  shares: Partial<Record<(typeof CORE_MICRO_KEYS)[number], number>>,
  defaultShare: number,
  extras: { saturatedFat: number; sodium: number; sugar: number }
) {
  const targets = resolveMicroTargets(PROFILE.gender, PROFILE.ageYears);
  const micros: Record<string, number> = { ...extras };

  for (const key of CORE_MICRO_KEYS) {
    const share = shares[key] ?? defaultShare;
    micros[key] = targets[key].targetGrams * share;
  }

  return micros;
}

const MEDITERRANEAN_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Greek Yogurt with Oats, Berries & Walnuts',
    foodSource: 'foundation',
    calories: 550,
    protein: 28,
    carbs: 60,
    fat: 22,
    fiber: 9,
    micros: scaleMicros({ calcium: 0.35, magnesium: 0.3, vitaminC: 0.35 }, 0.32, {
      saturatedFat: 4,
      sodium: 0.12,
      sugar: 18,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Grilled Salmon, Quinoa, Chickpeas & Olive Oil Salad',
    foodSource: 'foundation',
    calories: 850,
    protein: 52,
    carbs: 70,
    fat: 38,
    fiber: 14,
    micros: scaleMicros({ vitaminD: 0.85, vitaminB12: 0.9, potassium: 0.45 }, 0.42, {
      saturatedFat: 7,
      sodium: 0.85,
      sugar: 8,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Chicken, Lentils & Roasted Vegetables with Olive Oil',
    foodSource: 'foundation',
    calories: 800,
    protein: 50,
    carbs: 75,
    fat: 28,
    fiber: 14,
    micros: scaleMicros({ folate: 0.45, vitaminK: 0.5, vitaminC: 0.5 }, 0.36, {
      saturatedFat: 6,
      sodium: 0.95,
      sugar: 12,
    }),
  },
];

const DASH_OMNIVORE_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Rolled Oats, Skim Milk, Banana & Almonds',
    foodSource: 'foundation',
    calories: 580,
    protein: 22,
    carbs: 88,
    fat: 16,
    fiber: 10,
    micros: scaleMicros({ calcium: 0.4, magnesium: 0.35, vitaminE: 0.4 }, 0.3, {
      saturatedFat: 2,
      sodium: 0.18,
      sugar: 24,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Turkey Breast Whole-Grain Sandwich, Avocado & Apple',
    foodSource: 'foundation',
    calories: 820,
    protein: 48,
    carbs: 95,
    fat: 26,
    fiber: 14,
    micros: scaleMicros({ potassium: 0.4, folate: 0.35 }, 0.32, {
      saturatedFat: 4.5,
      sodium: 1.15,
      sugar: 22,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Baked Cod, Sweet Potato & Steamed Broccoli',
    foodSource: 'foundation',
    calories: 900,
    protein: 55,
    carbs: 105,
    fat: 24,
    fiber: 13,
    micros: scaleMicros({ vitaminA: 0.65, vitaminC: 0.6, vitaminK: 0.6 }, 0.35, {
      saturatedFat: 4.5,
      sodium: 0.85,
      sugar: 16,
    }),
  },
];

const WHOLE_FOOD_VEGAN_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Tofu Scramble, Spinach & Whole-Grain Toast',
    foodSource: 'foundation',
    calories: 560,
    protein: 28,
    carbs: 68,
    fat: 18,
    fiber: 11,
    micros: scaleMicros({ calcium: 0.45, vitaminB12: 0.1, vitaminD: 0.1 }, 0.3, {
      saturatedFat: 2.5,
      sodium: 0.55,
      sugar: 14,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Lentil & Quinoa Bowl with Kale, Tahini & Carrots',
    foodSource: 'foundation',
    calories: 840,
    protein: 34,
    carbs: 112,
    fat: 26,
    fiber: 20,
    micros: scaleMicros({ folate: 0.55, vitaminK: 0.7, vitaminB12: 0.1 }, 0.38, {
      saturatedFat: 3.5,
      sodium: 0.75,
      sugar: 18,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Tempeh, Black Beans, Brown Rice & Broccoli',
    foodSource: 'foundation',
    calories: 800,
    protein: 38,
    carbs: 98,
    fat: 24,
    fiber: 15,
    micros: scaleMicros({ magnesium: 0.45, iron: 0.5, vitaminB12: 0.1 }, 0.34, {
      saturatedFat: 4,
      sodium: 0.68,
      sugar: 12,
    }),
  },
];

const HIGH_PROTEIN_CUT_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Egg Whites, Cottage Cheese & Berries',
    foodSource: 'foundation',
    calories: 480,
    protein: 52,
    carbs: 38,
    fat: 12,
    fiber: 5,
    micros: scaleMicros({ vitaminB12: 0.4, calcium: 0.25 }, 0.22, {
      saturatedFat: 4.5,
      sodium: 0.95,
      sugar: 14,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Grilled Chicken Breast, White Rice & Mixed Greens',
    foodSource: 'foundation',
    calories: 670,
    protein: 62,
    carbs: 68,
    fat: 14,
    fiber: 7,
    micros: scaleMicros({ potassium: 0.28, vitaminK: 0.35 }, 0.25, {
      saturatedFat: 5.5,
      sodium: 1.05,
      sugar: 8,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Whey Isolate Shake & Lean Beef Stir-Fry',
    foodSource: 'foundation',
    calories: 600,
    protein: 51,
    carbs: 48,
    fat: 18,
    fiber: 6,
    micros: scaleMicros({ iron: 0.35, zinc: 0.45 }, 0.25, {
      saturatedFat: 7,
      sodium: 0.85,
      sugar: 13,
    }),
  },
];

const HIGH_CALORIE_BULK_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Whole Eggs, Oats, Whole Milk, Banana & Peanut Butter',
    foodSource: 'foundation',
    calories: 1150,
    protein: 55,
    carbs: 130,
    fat: 44,
    fiber: 10,
    micros: scaleMicros({ vitaminD: 0.3, calcium: 0.35 }, 0.28, {
      saturatedFat: 12,
      sodium: 0.95,
      sugar: 36,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Chicken Thighs, Jasmine Rice & Avocado',
    foodSource: 'foundation',
    calories: 1150,
    protein: 68,
    carbs: 135,
    fat: 36,
    fiber: 9,
    micros: scaleMicros({ potassium: 0.32, magnesium: 0.3 }, 0.27, {
      saturatedFat: 9,
      sodium: 1.85,
      sugar: 14,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Lean Beef Pasta with Mozzarella & Side Salad',
    foodSource: 'foundation',
    calories: 1100,
    protein: 72,
    carbs: 125,
    fat: 32,
    fiber: 9,
    micros: scaleMicros({ zinc: 0.45, iron: 0.4 }, 0.27, {
      saturatedFat: 13,
      sodium: 2.15,
      sugar: 26,
    }),
  },
];

const FAST_FOOD_MENU: DietQualityFoodEntry[] = [
  {
    dayKey: 1,
    foodName: 'Sausage Egg Biscuit, Hash Brown & Sweet Iced Coffee',
    foodSource: 'usda',
    calories: 950,
    protein: 26,
    carbs: 98,
    fat: 48,
    fiber: 3,
    micros: scaleMicros({}, 0.12, {
      saturatedFat: 18,
      sodium: 1.85,
      sugar: 38,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Double Cheeseburger, Large Fries & Regular Cola',
    foodSource: 'usda',
    calories: 1350,
    protein: 46,
    carbs: 162,
    fat: 56,
    fiber: 6,
    micros: scaleMicros({}, 0.16, {
      saturatedFat: 21,
      sodium: 2.35,
      sugar: 68,
    }),
  },
  {
    dayKey: 1,
    foodName: 'Pepperoni Pizza Slices & Milkshake',
    foodSource: 'usda',
    calories: 600,
    protein: 22,
    carbs: 76,
    fat: 24,
    fiber: 2.5,
    micros: scaleMicros({}, 0.1, {
      saturatedFat: 11,
      sodium: 1.25,
      sugar: 32,
    }),
  },
];

function scoreWeekOf(menu: DietQualityFoodEntry[], rules?: DietQualityRules) {
  const dayKeys = Array.from(
    { length: nutritionRules.dietQuality.minEligibleDays },
    (_, index) => index + 1
  );
  const entries = dayKeys.flatMap((dayKey) => menu.map((entry) => ({ ...entry, dayKey })));

  return evaluateDietQualityWindow(entries, dayKeys, PROFILE, rules);
}

describe('reference menus (research section 10)', () => {
  test('scores realistic whole-food menus >= 80, cut and bulk in 65-85, and fast food < 50', () => {
    const med = scoreWeekOf(MEDITERRANEAN_MENU);
    const dash = scoreWeekOf(DASH_OMNIVORE_MENU);
    const vegan = scoreWeekOf(WHOLE_FOOD_VEGAN_MENU);
    const cut = scoreWeekOf(HIGH_PROTEIN_CUT_MENU);
    const bulk = scoreWeekOf(HIGH_CALORIE_BULK_MENU);
    const fast = scoreWeekOf(FAST_FOOD_MENU);

    expect(med.score).toBeGreaterThanOrEqual(80);
    expect(dash.score).toBeGreaterThanOrEqual(80);
    expect(vegan.score).toBeGreaterThanOrEqual(80);

    expect(cut.score).toBeGreaterThanOrEqual(65);
    expect(cut.score).toBeLessThanOrEqual(85);

    expect(bulk.score).toBeGreaterThanOrEqual(65);
    expect(bulk.score).toBeLessThanOrEqual(85);

    expect(fast.score).toBeLessThan(50);
  });

  test('preserves whole-food > cut/bulk > fast-food rank order across +/-5 weight perturbations', () => {
    const weightKeys = Object.keys(nutritionRules.dietQuality.weights) as Array<
      keyof DietQualityRules['weights']
    >;

    for (let i = 0; i < weightKeys.length; i++) {
      const targetKey = weightKeys[i];
      const partnerKey = weightKeys[(i + 1) % weightKeys.length];

      for (const delta of [5, -5]) {
        const perturbedWeights = {
          ...nutritionRules.dietQuality.weights,
          [targetKey]: nutritionRules.dietQuality.weights[targetKey] + delta,
          [partnerKey]: nutritionRules.dietQuality.weights[partnerKey] - delta,
        };
        const perturbedRules: DietQualityRules = {
          ...nutritionRules.dietQuality,
          weights: perturbedWeights,
        };

        const medScore = scoreWeekOf(MEDITERRANEAN_MENU, perturbedRules).score!;
        const dashScore = scoreWeekOf(DASH_OMNIVORE_MENU, perturbedRules).score!;
        const veganScore = scoreWeekOf(WHOLE_FOOD_VEGAN_MENU, perturbedRules).score!;
        const cutScore = scoreWeekOf(HIGH_PROTEIN_CUT_MENU, perturbedRules).score!;
        const bulkScore = scoreWeekOf(HIGH_CALORIE_BULK_MENU, perturbedRules).score!;
        const fastScore = scoreWeekOf(FAST_FOOD_MENU, perturbedRules).score!;

        const minWholeFood = Math.min(medScore, dashScore, veganScore);
        const maxCutOrBulk = Math.max(cutScore, bulkScore);
        const minCutOrBulk = Math.min(cutScore, bulkScore);

        expect(minWholeFood).toBeGreaterThan(maxCutOrBulk);
        expect(minCutOrBulk).toBeGreaterThan(fastScore);
      }
    }
  });
});

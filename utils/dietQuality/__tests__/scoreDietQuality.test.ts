import { type DietQualityRules, nutritionRules } from '@/utils/rules/nutrition';

import { sanitizeDietEntry } from '../sanitizeEntry';
import { evaluateDietQualityWindow, evaluateDietQualityWithTrend } from '../scoreDietQuality';
import { CORE_MICRO_KEYS, resolveMicroTargets } from '../targets';
import type {
  DietQualityComponentId,
  DietQualityFoodEntry,
  DietQualityProfile,
  DietQualityScoreSummary,
} from '../types';

const MALE_30_75KG: DietQualityProfile = {
  gender: 'male',
  ageYears: 30,
  proteinReferenceWeightKg: 75,
};

function buildFullMicros(
  profile: DietQualityProfile,
  adequacyMultiplier: number,
  overrides: Partial<Record<'saturatedFat' | 'sodium' | 'sugar', number>> = {}
) {
  const targets = resolveMicroTargets(profile.gender, profile.ageYears);
  const micros: Record<string, number> = { ...overrides };

  for (const key of CORE_MICRO_KEYS) {
    micros[key] = targets[key].targetGrams * adequacyMultiplier;
  }

  return micros;
}

function getComponent(summary: DietQualityScoreSummary, id: DietQualityComponentId) {
  const found = summary.components.find((component) => component.id === id);
  if (!found) {
    throw new Error(`Missing component ${id}`);
  }
  return found;
}

function scoreDay(
  entries: DietQualityFoodEntry[],
  profile: DietQualityProfile,
  rules: DietQualityRules = nutritionRules.dietQuality
) {
  const dayKeys = [...new Set(entries.map((entry) => entry.dayKey))];

  return evaluateDietQualityWindow(entries, dayKeys, profile, {
    ...rules,
    minEligibleDays: 1,
    minDayCalories: 0,
  });
}

describe('targets and age/sex brackets', () => {
  test('silently uses age 19-30 adult table when ageYears is null', () => {
    const nullAge = resolveMicroTargets('female', null);
    const adult19To30 = resolveMicroTargets('female', 25);

    expect(nullAge).toEqual(adult19To30);
  });

  test('selects correct NIH ODS age brackets across boundaries', () => {
    expect(resolveMicroTargets('male', 18).calcium.targetDisplay).toBe(1300);
    expect(resolveMicroTargets('male', 19).calcium.targetDisplay).toBe(1000);
    expect(resolveMicroTargets('male', 30).magnesium.targetDisplay).toBe(400);
    expect(resolveMicroTargets('male', 31).magnesium.targetDisplay).toBe(420);
    expect(resolveMicroTargets('female', 50).iron.targetDisplay).toBe(18);
    expect(resolveMicroTargets('female', 51).iron.targetDisplay).toBe(8);
    expect(resolveMicroTargets('female', 70).vitaminD.targetDisplay).toBe(15);
    expect(resolveMicroTargets('female', 71).vitaminD.targetDisplay).toBe(20);
  });

  test('computes arithmetic midpoint of male and female targets for gender other', () => {
    const other = resolveMicroTargets('other', 30);
    const male = resolveMicroTargets('male', 30);
    const female = resolveMicroTargets('female', 30);

    expect(other.potassium.targetDisplay).toBe(
      (male.potassium.targetDisplay + female.potassium.targetDisplay) / 2
    );
    expect(other.iron.targetDisplay).toBe(
      (male.iron.targetDisplay + female.iron.targetDisplay) / 2
    );
    expect(other.vitaminK.targetDisplay).toBe(
      (male.vitaminK.targetDisplay + female.vitaminK.targetDisplay) / 2
    );
  });

  test('converts mg and mcg display targets into grams', () => {
    const targets = resolveMicroTargets('male', 30);

    expect(targets.potassium.unit).toBe('mg');
    expect(targets.potassium.targetDisplay).toBe(3400);
    expect(targets.potassium.targetGrams).toBeCloseTo(3.4, 8);

    expect(targets.vitaminA.unit).toBe('mcg');
    expect(targets.vitaminA.targetDisplay).toBe(900);
    expect(targets.vitaminA.targetGrams).toBeCloseTo(0.0009, 10);

    expect(targets.vitaminB12.unit).toBe('mcg');
    expect(targets.vitaminB12.targetDisplay).toBe(2.4);
    expect(targets.vitaminB12.targetGrams).toBeCloseTo(0.0000024, 12);
  });
});

describe('worked examples (research section 8)', () => {
  const balancedOmnivore: DietQualityFoodEntry = {
    dayKey: 20261201,
    foodSource: 'foundation',
    calories: 2400,
    protein: 140,
    carbs: 260,
    fat: 75,
    fiber: 40,
    micros: buildFullMicros(MALE_30_75KG, 1.0, {
      saturatedFat: 18,
      sodium: 2.2,
      sugar: 45,
    }),
  };

  const highProteinCut: DietQualityFoodEntry = {
    dayKey: 20261201,
    foodSource: 'foundation',
    calories: 1800,
    protein: 160,
    carbs: 160,
    fat: 45,
    fiber: 28,
    micros: buildFullMicros(MALE_30_75KG, 0.9, {
      saturatedFat: 12,
      sodium: 3.0546,
      sugar: 30,
    }),
  };

  const wholeFoodVegan: DietQualityFoodEntry = {
    dayKey: 20261201,
    foodSource: 'foundation',
    calories: 2200,
    protein: 92,
    carbs: 310,
    fat: 60,
    fiber: 45,
    micros: buildFullMicros(MALE_30_75KG, 0.95, {
      saturatedFat: 11,
      sodium: 1.8,
      sugar: 65,
    }),
  };

  const fastFoodDay: DietQualityFoodEntry = {
    dayKey: 20261201,
    foodSource: 'usda',
    calories: 2800,
    protein: 95,
    carbs: 320,
    fat: 120,
    fiber: 12.45,
    micros: buildFullMicros(MALE_30_75KG, 0.45, {
      saturatedFat: 40.44,
      sodium: 4.7707,
      sugar: 122.4,
    }),
  };

  test('matches exact component points for shipped rebalanced weights (25/20/15/20/10/10)', () => {
    const balanced = scoreDay([balancedOmnivore], MALE_30_75KG);
    expect(getComponent(balanced, 'fiber').earnedPoints).toBeCloseTo(25, 2);
    expect(getComponent(balanced, 'saturatedFat').earnedPoints).toBeCloseTo(15, 2);
    expect(getComponent(balanced, 'sodium').earnedPoints).toBeCloseTo(20, 2);
    expect(getComponent(balanced, 'sugar').earnedPoints).toBeCloseTo(10, 2);
    expect(getComponent(balanced, 'protein').earnedPoints).toBeCloseTo(10, 2);
    expect(getComponent(balanced, 'micros').earnedPoints).toBeCloseTo(20, 2);
    expect(balanced.score).toBeCloseTo(100, 2);
    expect(balanced.band).toBe('strong');

    const cut = scoreDay([highProteinCut], MALE_30_75KG);
    expect(getComponent(cut, 'fiber').earnedPoints).toBeCloseTo(25, 2);
    expect(getComponent(cut, 'saturatedFat').earnedPoints).toBeCloseTo(15, 2);
    expect(getComponent(cut, 'sodium').earnedPoints).toBeCloseTo(6.73, 2);
    expect(getComponent(cut, 'sugar').earnedPoints).toBeCloseTo(10, 2);
    expect(getComponent(cut, 'protein').earnedPoints).toBeCloseTo(10, 2);

    const vegan = scoreDay([wholeFoodVegan], MALE_30_75KG);
    expect(getComponent(vegan, 'fiber').earnedPoints).toBeCloseTo(25, 2);
    expect(getComponent(vegan, 'saturatedFat').earnedPoints).toBeCloseTo(15, 2);
    expect(getComponent(vegan, 'sodium').earnedPoints).toBeCloseTo(20, 2);
    expect(getComponent(vegan, 'sugar').earnedPoints).toBeCloseTo(8.79, 2);
    expect(getComponent(vegan, 'protein').earnedPoints).toBeCloseTo(7.67, 2);

    const fast = scoreDay([fastFoodDay], MALE_30_75KG);
    expect(getComponent(fast, 'fiber').earnedPoints).toBeCloseTo(7.94, 2);
    expect(getComponent(fast, 'saturatedFat').earnedPoints).toBeCloseTo(5.63, 2);
    expect(getComponent(fast, 'sodium').earnedPoints).toBeCloseTo(6.58, 2);
    expect(getComponent(fast, 'sugar').earnedPoints).toBeCloseTo(5.01, 2);
    expect(getComponent(fast, 'protein').earnedPoints).toBeCloseTo(7.92, 2);
  });

  test('matches original 20/15 weights for fiber and sodium worked examples', () => {
    const originalWeightRules = {
      ...nutritionRules.dietQuality,
      weights: {
        fiber: 20,
        micros: 25,
        saturatedFat: 15,
        sodium: 15,
        sugar: 15,
        protein: 10,
      },
    };

    const cut = scoreDay([highProteinCut], MALE_30_75KG, originalWeightRules);
    expect(getComponent(cut, 'sodium').earnedPoints).toBeCloseTo(5.05, 2);

    const fast = scoreDay([fastFoodDay], MALE_30_75KG, originalWeightRules);
    expect(getComponent(fast, 'fiber').earnedPoints).toBeCloseTo(6.35, 2);
    expect(getComponent(fast, 'sodium').earnedPoints).toBeCloseTo(4.94, 2);
  });
});

describe('sanitization: unknown vs zero, fiber rule, zero-macro inference, snapshot rule', () => {
  test('keeps missing sodium distinct from stated sodium = 0', () => {
    const base: DietQualityFoodEntry = {
      dayKey: 20261201,
      foodSource: 'foundation',
      calories: 1500,
      protein: 120,
      carbs: 150,
      fat: 40,
      fiber: 25,
      micros: buildFullMicros(MALE_30_75KG, 1.0, {
        saturatedFat: 8,
        sugar: 20,
      }),
    };

    const missingSodium = scoreDay([base], MALE_30_75KG);
    expect(getComponent(missingSodium, 'sodium').known).toBe(false);
    expect(getComponent(missingSodium, 'sodium').earnedPoints).toBeNull();
    expect(missingSodium.missingComponents).toContain('sodium');

    const statedZeroSodium = scoreDay(
      [{ ...base, micros: { ...base.micros, sodium: 0 } }],
      MALE_30_75KG
    );
    expect(getComponent(statedZeroSodium, 'sodium').known).toBe(true);
    expect(getComponent(statedZeroSodium, 'sodium').earnedPoints).toBe(20);
    expect(getComponent(statedZeroSodium, 'sodium').value).toBe(0);
  });

  test('applies fiber unknown rule for openfood and musclog when carbs > 0 and fiber === 0', () => {
    const openfoodZeroFiber = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'openfood',
      calories: 200,
      protein: 5,
      carbs: 40,
      fat: 2,
      fiber: 0,
    });
    expect(openfoodZeroFiber.fiber).toBeUndefined();

    const musclogZeroFiber = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'musclog',
      calories: 200,
      protein: 5,
      carbs: 40,
      fat: 2,
      fiber: 0,
    });
    expect(musclogZeroFiber.fiber).toBeUndefined();

    const openfoodZeroCarbs = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'openfood',
      calories: 200,
      protein: 20,
      carbs: 0,
      fat: 12,
      fiber: 0,
    });
    expect(openfoodZeroCarbs.fiber).toBe(0);

    const cnfZeroFiber = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'cnf',
      calories: 200,
      protein: 5,
      carbs: 40,
      fat: 2,
      fiber: 0,
    });
    expect(cnfZeroFiber.fiber).toBe(0);

    const userZeroFiber = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'user',
      calories: 200,
      protein: 5,
      carbs: 40,
      fat: 2,
      fiber: 0,
    });
    expect(userZeroFiber.fiber).toBe(0);
  });

  test('infers zero fiber/sugar when carbs === 0 and zero saturatedFat when fat === 0', () => {
    const zeroCarbAndFat = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'openfood',
      calories: 120,
      protein: 30,
      carbs: 0,
      fat: 0,
      fiber: 0,
      micros: {},
    });

    expect(zeroCarbAndFat.fiber).toBe(0);
    expect(zeroCarbAndFat.micros.sugar).toBe(0);
    expect(zeroCarbAndFat.micros.saturatedFat).toBe(0);
    expect(zeroCarbAndFat.micros.sodium).toBeUndefined();
  });

  test('applies old-snapshot zero rule for external and AI snapshots unless currentFoodMicros confirms 0', () => {
    const externalSnapshotUnconfirmed = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'usda',
      fromSnapshotMicros: true,
      calories: 300,
      protein: 10,
      carbs: 30,
      fat: 15,
      fiber: 3,
      micros: { sugar: 0, saturatedFat: 0, sodium: 0, potassium: 0 },
    });
    expect(externalSnapshotUnconfirmed.micros.sugar).toBeUndefined();
    expect(externalSnapshotUnconfirmed.micros.saturatedFat).toBeUndefined();
    expect(externalSnapshotUnconfirmed.micros.sodium).toBeUndefined();
    expect(externalSnapshotUnconfirmed.micros.potassium).toBe(0);

    const aiFlaggedSnapshot = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'user',
      isAiGenerated: true,
      fromSnapshotMicros: true,
      calories: 300,
      protein: 10,
      carbs: 30,
      fat: 15,
      fiber: 3,
      micros: { sugar: 0, saturatedFat: 0, sodium: 0 },
    });
    expect(aiFlaggedSnapshot.micros.sugar).toBeUndefined();
    expect(aiFlaggedSnapshot.micros.saturatedFat).toBeUndefined();
    expect(aiFlaggedSnapshot.micros.sodium).toBeUndefined();

    const externalSnapshotConfirmedZero = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'openfood',
      fromSnapshotMicros: true,
      calories: 300,
      protein: 10,
      carbs: 30,
      fat: 15,
      fiber: 3,
      micros: { sugar: 0, saturatedFat: 0, sodium: 0 },
      currentFoodMicros: { sugar: 0, saturatedFat: 2, sodium: 0 },
    });
    expect(externalSnapshotConfirmedZero.micros.sugar).toBe(0);
    expect(externalSnapshotConfirmedZero.micros.saturatedFat).toBeUndefined();
    expect(externalSnapshotConfirmedZero.micros.sodium).toBe(0);

    const cnfSnapshotKeepsZero = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'cnf',
      fromSnapshotMicros: true,
      calories: 300,
      protein: 10,
      carbs: 30,
      fat: 15,
      fiber: 3,
      micros: { sugar: 0, saturatedFat: 0, sodium: 0 },
    });
    expect(cnfSnapshotKeepsZero.micros.sugar).toBe(0);
    expect(cnfSnapshotKeepsZero.micros.saturatedFat).toBe(0);
    expect(cnfSnapshotKeepsZero.micros.sodium).toBe(0);

    const foundationSnapshotKeepsZero = sanitizeDietEntry({
      dayKey: 20261201,
      foodSource: 'foundation',
      fromSnapshotMicros: true,
      calories: 300,
      protein: 10,
      carbs: 30,
      fat: 15,
      fiber: 3,
      micros: { sugar: 0, saturatedFat: 0, sodium: 0 },
    });
    expect(foundationSnapshotKeepsZero.micros.sugar).toBe(0);
    expect(foundationSnapshotKeepsZero.micros.saturatedFat).toBe(0);
    expect(foundationSnapshotKeepsZero.micros.sodium).toBe(0);
  });

  test('clamps negative numbers to 0 and ignores non-finite values', () => {
    const dirty = sanitizeDietEntry({
      dayKey: 20261201,
      calories: -100,
      protein: Number.NaN,
      carbs: 20,
      fat: -5,
      fiber: -2,
      micros: {
        sodium: -1,
        sugar: Number.POSITIVE_INFINITY,
        potassium: Number.NEGATIVE_INFINITY,
        calcium: 0.5,
      },
    });

    expect(dirty.calories).toBe(0);
    expect(dirty.protein).toBe(0);
    expect(dirty.fat).toBe(0);
    expect(dirty.fiber).toBe(0);
    expect(dirty.micros.sodium).toBe(0);
    expect(dirty.micros.sugar).toBeUndefined();
    expect(dirty.micros.potassium).toBeUndefined();
    expect(dirty.micros.calcium).toBe(0.5);
    expect(dirty.micros.saturatedFat).toBe(0);
  });
});

describe('gates, coverage, scaling, fallbacks, callouts, and trends', () => {
  const fullDayTemplate = (dayKey: number, calories: number): DietQualityFoodEntry => ({
    dayKey,
    foodSource: 'foundation',
    foodName: `Day ${dayKey} meal`,
    calories,
    protein: 130,
    carbs: 220,
    fat: 60,
    fiber: 35,
    micros: buildFullMicros(MALE_30_75KG, 1.0, {
      saturatedFat: 8,
      sodium: 1.0,
      sugar: 20,
    }),
  });

  test('enforces 999 vs 1000 kcal day eligibility and 3 vs 4 eligible days in 7-day window', () => {
    const windowDays = [1, 2, 3, 4, 5, 6, 7];
    const threeEligibleOneBelow = [
      fullDayTemplate(1, 1500),
      fullDayTemplate(2, 1500),
      fullDayTemplate(3, 1000),
      fullDayTemplate(4, 999),
    ];

    const insufficient = evaluateDietQualityWindow(threeEligibleOneBelow, windowDays, MALE_30_75KG);
    expect(insufficient.status).toBe('insufficient_days');
    expect(insufficient.eligibleDayCount).toBe(3);
    expect(insufficient.loggedDayCount).toBe(4);
    expect(insufficient.score).toBeNull();
    expect(insufficient.band).toBeNull();
    expect(insufficient.coverageBadge).toBeNull();
    expect(insufficient.components.some((c) => c.known)).toBe(true);

    const fourEligible = [
      fullDayTemplate(1, 1500),
      fullDayTemplate(2, 1500),
      fullDayTemplate(3, 1000),
      fullDayTemplate(4, 1000),
    ];
    const sufficient = evaluateDietQualityWindow(fourEligible, windowDays, MALE_30_75KG);
    expect(sufficient.status).toBe('scored');
    expect(sufficient.eligibleDayCount).toBe(4);
    expect(sufficient.score).toBeCloseTo(100, 2);
  });

  test('enforces 69.9% vs 70.0% per-nutrient energy coverage', () => {
    const makePair = (knownKcal: number, unknownKcal: number): DietQualityFoodEntry[] => [
      {
        dayKey: 1,
        foodSource: 'foundation',
        calories: knownKcal,
        protein: 90,
        carbs: 150,
        fat: 40,
        fiber: 25,
        micros: buildFullMicros(MALE_30_75KG, 1.0, {
          saturatedFat: 10,
          sodium: 1.5,
          sugar: 20,
        }),
      },
      {
        dayKey: 1,
        foodSource: 'openfood',
        foodName: 'Mystery Snack',
        calories: unknownKcal,
        protein: 40,
        carbs: 60,
        fat: 20,
        fiber: 0,
        micros: {},
      },
    ];

    const justBelow = scoreDay(makePair(699, 301), MALE_30_75KG);
    expect(getComponent(justBelow, 'sodium').coverageShare).toBeCloseTo(0.699, 4);
    expect(getComponent(justBelow, 'sodium').known).toBe(false);
    expect(getComponent(justBelow, 'fiber').known).toBe(false);

    const exactThreshold = scoreDay(makePair(700, 300), MALE_30_75KG);
    expect(getComponent(exactThreshold, 'sodium').coverageShare).toBeCloseTo(0.7, 4);
    expect(getComponent(exactThreshold, 'sodium').known).toBe(true);
    expect(getComponent(exactThreshold, 'fiber').known).toBe(true);
  });

  test('scales micronutrient intake by totalKcal / knownKcal at 75% coverage and caps at 100%', () => {
    const targets = resolveMicroTargets(MALE_30_75KG.gender, MALE_30_75KG.ageYears);
    const knownMicros = buildFullMicros(MALE_30_75KG, 0.75, {
      saturatedFat: 10,
      sodium: 1.2,
      sugar: 20,
    });
    knownMicros.calcium = targets.calcium.targetGrams * 1.5;

    const summary = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 750,
          protein: 90,
          carbs: 90,
          fat: 25,
          fiber: 20,
          micros: knownMicros,
        },
        {
          dayKey: 1,
          foodSource: 'user',
          calories: 250,
          protein: 30,
          carbs: 30,
          fat: 10,
          fiber: 5,
          micros: { saturatedFat: 2, sodium: 0.2, sugar: 5 },
        },
      ],
      MALE_30_75KG
    );

    const potassium = summary.micros.find((m) => m.key === 'potassium')!;
    expect(potassium.known).toBe(true);
    expect(potassium.coverageShare).toBeCloseTo(0.75, 4);
    expect(potassium.adequacyRatio).toBeCloseTo(1.0, 4);
    expect(potassium.dailyIntakeDisplay).toBeCloseTo(targets.potassium.targetDisplay, 2);

    const calcium = summary.micros.find((m) => m.key === 'calcium')!;
    expect(calcium.adequacyRatio).toBeCloseTo(2.0, 4);
    expect(calcium.cappedRatio).toBe(1.0);
    expect(getComponent(summary, 'micros').earnedPoints).toBeCloseTo(20, 4);
  });

  test('enforces 5 vs 6 tracked micros gate', () => {
    const targets = resolveMicroTargets(MALE_30_75KG.gender, MALE_30_75KG.ageYears);
    const fiveMicros: Record<string, number> = { saturatedFat: 10, sodium: 1.2, sugar: 20 };
    for (const key of CORE_MICRO_KEYS.slice(0, 5)) {
      fiveMicros[key] = targets[key].targetGrams;
    }

    const withFive = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 1800,
          protein: 130,
          carbs: 200,
          fat: 50,
          fiber: 30,
          micros: fiveMicros,
        },
      ],
      MALE_30_75KG
    );
    expect(getComponent(withFive, 'micros').microsTrackedCount).toBe(5);
    expect(getComponent(withFive, 'micros').known).toBe(false);
    expect(withFive.judgedPoints).toBe(80);
    expect(withFive.coverageBadge).toBe('partial');

    const sixMicros = {
      ...fiveMicros,
      [CORE_MICRO_KEYS[5]]: targets[CORE_MICRO_KEYS[5]].targetGrams,
    };
    const withSix = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 1800,
          protein: 130,
          carbs: 200,
          fat: 50,
          fiber: 30,
          micros: sixMicros,
        },
      ],
      MALE_30_75KG
    );
    expect(getComponent(withSix, 'micros').microsTrackedCount).toBe(6);
    expect(getComponent(withSix, 'micros').known).toBe(true);
    expect(withSix.judgedPoints).toBe(100);
    expect(withSix.coverageBadge).toBe('high');
  });

  test('enforces 65/70 judgedPoints gate and 85/90 high-coverage badge gate', () => {
    const missing35: DietQualityFoodEntry = {
      dayKey: 1,
      foodSource: 'openfood',
      calories: 1800,
      protein: 130,
      carbs: 200,
      fat: 50,
      fiber: 0,
      micros: buildFullMicros(MALE_30_75KG, 1.0, {
        saturatedFat: 10,
        sodium: 1.5,
      }),
    };
    const judged65 = scoreDay([missing35], MALE_30_75KG);
    expect(judged65.judgedPoints).toBe(65);
    expect(judged65.status).toBe('insufficient_coverage');
    expect(judged65.score).toBeNull();
    expect(judged65.coverageBadge).toBeNull();

    const missing25: DietQualityFoodEntry = {
      ...missing35,
      micros: { ...missing35.micros, sugar: 20 },
    };
    const judged75 = scoreDay([missing25], MALE_30_75KG);
    expect(judged75.judgedPoints).toBe(75);
    expect(judged75.status).toBe('scored');
    expect(judged75.coverageBadge).toBe('partial');

    const judged85 = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 1800,
          protein: 130,
          carbs: 200,
          fat: 50,
          fiber: 30,
          micros: buildFullMicros(MALE_30_75KG, 1.0, { sodium: 1.5, sugar: 20 }),
        },
      ],
      MALE_30_75KG
    );
    expect(judged85.judgedPoints).toBe(85);
    expect(judged85.coverageBadge).toBe('partial');

    const judged90 = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 1800,
          protein: 130,
          carbs: 200,
          fat: 50,
          fiber: 30,
          micros: buildFullMicros(MALE_30_75KG, 1.0, {
            saturatedFat: 10,
            sodium: 1.5,
          }),
        },
      ],
      MALE_30_75KG
    );
    expect(judged90.judgedPoints).toBe(90);
    expect(judged90.coverageBadge).toBe('high');
  });

  test('falls back to protein % of energy (0-15%) when proteinReferenceWeightKg is null', () => {
    const noWeightProfile: DietQualityProfile = {
      gender: 'female',
      ageYears: null,
      proteinReferenceWeightKg: null,
    };

    const halfway = scoreDay(
      [
        {
          dayKey: 1,
          foodSource: 'foundation',
          calories: 2000,
          protein: 37.5,
          carbs: 300,
          fat: 70,
          fiber: 30,
          micros: buildFullMicros(noWeightProfile, 1.0, {
            saturatedFat: 10,
            sodium: 1.5,
            sugar: 20,
          }),
        },
      ],
      noWeightProfile
    );

    const protein = getComponent(halfway, 'protein');
    expect(protein.proteinBasis).toBe('percent_energy');
    expect(protein.value).toBeCloseTo(7.5, 4);
    expect(protein.earnedPoints).toBeCloseTo(5.0, 4);
  });

  test('flags lowMicroCallouts only for known micros < 50%', () => {
    const targets = resolveMicroTargets(MALE_30_75KG.gender, MALE_30_75KG.ageYears);
    const partialMicros = buildFullMicros(MALE_30_75KG, 1.0, {
      saturatedFat: 10,
      sodium: 1.5,
      sugar: 20,
    });
    partialMicros.vitaminD = targets.vitaminD.targetGrams * 0.25;
    partialMicros.potassium = targets.potassium.targetGrams * 0.49;
    partialMicros.calcium = targets.calcium.targetGrams * 0.5;
    delete partialMicros.iron;

    const summary = scoreDay(
      [
        {
          dayKey: 1,
          foodId: 'food-a',
          foodName: 'Whole Grain Oats',
          foodSource: 'foundation',
          calories: 1800,
          protein: 120,
          carbs: 220,
          fat: 45,
          fiber: 30,
          micros: partialMicros,
        },
      ],
      MALE_30_75KG
    );

    expect(summary.lowMicroCallouts.map((c) => c.key)).toEqual(['vitaminD', 'potassium']);
    expect(summary.lowMicroCallouts[0].adequacyPercent).toBe(25);
    expect(summary.lowMicroCallouts[1].adequacyPercent).toBe(49);
  });

  test('ranks topMissingFoods by calories and does not flag unknown micros as low', () => {
    const targets = resolveMicroTargets(MALE_30_75KG.gender, MALE_30_75KG.ageYears);
    const partialMicros = buildFullMicros(MALE_30_75KG, 1.0, {
      saturatedFat: 10,
      sodium: 1.5,
      sugar: 20,
    });
    partialMicros.vitaminD = targets.vitaminD.targetGrams * 0.25;

    const summary = scoreDay(
      [
        {
          dayKey: 1,
          foodId: 'food-a',
          foodName: 'Whole Grain Oats',
          foodSource: 'foundation',
          calories: 1400,
          protein: 80,
          carbs: 200,
          fat: 30,
          fiber: 30,
          micros: partialMicros,
        },
        {
          dayKey: 1,
          foodId: 'food-b',
          foodName: 'Barcoded Pasta',
          foodSource: 'openfood',
          calories: 700,
          protein: 25,
          carbs: 140,
          fat: 5,
          fiber: 0,
          micros: {},
        },
        {
          dayKey: 1,
          foodId: 'food-c',
          foodName: 'Sweet Roll',
          foodSource: 'openfood',
          calories: 400,
          protein: 6,
          carbs: 60,
          fat: 15,
          fiber: 0,
          micros: { saturatedFat: 8, sodium: 0.4, sugar: 25 },
        },
        {
          dayKey: 1,
          foodId: 'food-d',
          foodName: 'Small Candy',
          foodSource: 'openfood',
          calories: 100,
          protein: 0,
          carbs: 20,
          fat: 2,
          fiber: 0,
          micros: {},
        },
      ],
      MALE_30_75KG
    );

    expect(summary.lowMicroCallouts).toEqual([]);
    expect(summary.missingComponents).toEqual([
      'fiber',
      'micros',
      'saturatedFat',
      'sodium',
      'sugar',
    ]);
    expect(summary.topMissingFoods).toHaveLength(3);
    expect(summary.topMissingFoods[0].foodName).toBe('Barcoded Pasta');
    expect(summary.topMissingFoods[0].calories).toBe(700);
    expect(summary.topMissingFoods[0].missingComponents).toEqual([
      'fiber',
      'micros',
      'saturatedFat',
      'sodium',
      'sugar',
    ]);
    expect(summary.topMissingFoods[1].foodName).toBe('Sweet Roll');
    expect(summary.topMissingFoods[2].foodName).toBe('Small Candy');
  });

  test('computes week-over-week trend with +/-5 point meaningful change threshold', () => {
    const prevWindow = [1, 2, 3, 4, 5, 6, 7];
    const currWindow = [8, 9, 10, 11, 12, 13, 14];

    const makeDayWithScore = (dayKey: number, fiberPointsTarget: number): DietQualityFoodEntry => ({
      dayKey,
      foodSource: 'foundation',
      calories: 2000,
      protein: 140,
      carbs: 220,
      fat: 60,
      fiber: (fiberPointsTarget / 25) * 14 * 2,
      micros: buildFullMicros(MALE_30_75KG, 0.5, {
        saturatedFat: 10,
        sodium: 1.5,
        sugar: 20,
      }),
    });

    const buildWeek = (days: number[], fiberPts: number) =>
      days.slice(0, 4).map((dayKey) => makeDayWithScore(dayKey, fiberPts));

    const similarComparison = evaluateDietQualityWithTrend(
      [...buildWeek(prevWindow, 10), ...buildWeek(currWindow, 14.9)],
      currWindow,
      prevWindow,
      MALE_30_75KG
    );
    expect(similarComparison.trend?.direction).toBe('similar');
    expect(similarComparison.trend?.delta).toBeCloseTo(4.9, 4);

    const upComparison = evaluateDietQualityWithTrend(
      [...buildWeek(prevWindow, 10), ...buildWeek(currWindow, 15.0)],
      currWindow,
      prevWindow,
      MALE_30_75KG
    );
    expect(upComparison.trend?.direction).toBe('up');
    expect(upComparison.trend?.delta).toBeCloseTo(5.0, 4);

    const downComparison = evaluateDietQualityWithTrend(
      [...buildWeek(prevWindow, 15.0), ...buildWeek(currWindow, 10.0)],
      currWindow,
      prevWindow,
      MALE_30_75KG
    );
    expect(downComparison.trend?.direction).toBe('down');
    expect(downComparison.trend?.delta).toBeCloseTo(-5.0, 4);
  });
});

describe('AI estimates', () => {
  const entry = (
    calories: number,
    isAiGenerated: boolean,
    micros = true
  ): DietQualityFoodEntry => ({
    dayKey: 20261201,
    foodSource: 'foundation',
    isAiGenerated,
    calories,
    protein: 75,
    carbs: 120,
    fat: 35,
    fiber: 15,
    micros: micros
      ? buildFullMicros(MALE_30_75KG, 0.8, { saturatedFat: 10, sodium: 1.2, sugar: 20 })
      : { saturatedFat: 10, sodium: 1.2, sugar: 20 },
  });
  const mix = (aiKcal: number, micros = true) =>
    scoreDay([entry(aiKcal, true, micros), entry(2000 - aiKcal, false, micros)], MALE_30_75KG);

  test('reports the calorie share of AI-estimated entries', () => {
    expect(mix(500).aiEstimatedShare).toBeCloseTo(0.25, 8);
    expect(scoreDay([entry(0, true)], MALE_30_75KG).aiEstimatedShare).toBe(0);
    expect(scoreDay([entry(0, true)], MALE_30_75KG).includesAiEstimates).toBe(false);
  });

  test('mentions AI estimates from the notice share upwards', () => {
    expect(mix(0).includesAiEstimates).toBe(false);
    expect(mix(199).includesAiEstimates).toBe(false);
    expect(mix(200).includesAiEstimates).toBe(true);
  });

  test('replaces high coverage with estimated only above the maximum share', () => {
    expect(mix(0).coverageBadge).toBe('high');
    expect(mix(1000).coverageBadge).toBe('high');
    expect(mix(1001).coverageBadge).toBe('estimated');
  });

  test('keeps partial coverage however much is estimated', () => {
    const summary = mix(2000, false);

    expect(summary.coverageBadge).toBe('partial');
    expect(summary.includesAiEstimates).toBe(true);
  });

  test('leaves the score unchanged', () => {
    expect(mix(2000).score).toBe(mix(0).score);
    expect(mix(2000).score).not.toBeNull();
  });
});

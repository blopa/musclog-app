import rawJson from '@/data/rules/nutrition.json';
import {
  MIN_FAT_CALORIE_SHARE,
  MAX_PROTEIN_CALORIE_SHARE,
  PROTEIN_G_PER_KG_BODYWEIGHT,
  PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT,
  MIN_CALORIES_FEMALE,
  MIN_CALORIES_MALE,
} from '@/utils/nutritionCalculator';
import { UNDERWEIGHT_BMI } from '@/utils/nutritionSafety';
import { parseNutritionRules, nutritionRules } from '@/utils/rules/nutrition';

const mutate = (change: (raw: any) => void) => {
  const raw = structuredClone(rawJson) as any;
  change(raw);
  return raw;
};

describe('nutrition rules', () => {
  it('parses the committed JSON unchanged', () => {
    expect(() => parseNutritionRules(structuredClone(rawJson))).not.toThrow();
  });

  it('pins the shipped values', () => {
    expect(nutritionRules.minCalories).toEqual({ female: 1200, male: 1500, bmrShare: 0.8 });
    expect(nutritionRules.underweightBmi).toBe(18.5);
    expect(nutritionRules.mealGeneration).toEqual({ minDescriptionLength: 10 });
    expect(nutritionRules.photoRouting).toEqual({
      labelMinNutrients: 3,
      labelMinAmounts: 3,
      unsureMinNutrients: 2,
      unsureMinWords: 20,
    });
    expect(nutritionRules.labelCheck).toEqual({
      energyToleranceShare: 0.045,
      energyToleranceKcal: 5,
      servingRatioTolerance: 0.08,
    });
    expect(nutritionRules.liveLabel).toEqual({
      windowFrames: 12,
      lockAfterFrames: 2,
      stuckAfterFrames: 16,
      maxMacroG: 100,
    });
    expect(nutritionRules.cyrillicLookalikes).toEqual({ minProofWords: 2 });
    expect(nutritionRules.chineseReader).toEqual({ minUnnamedFigures: 3 });
    expect(nutritionRules.mealTypeInference).toEqual({
      recentLogWindowMinutes: 20,
      typicalHours: { breakfast: 8, lunch: 13, snack: 16, dinner: 19, other: 12 },
    });
    expect(nutritionRules.bodyLimits).toEqual({
      heightCm: { min: 100, max: 250 },
      weightKg: { min: 30, max: 300 },
      bodyFatPercent: { min: 5, max: 60 },
    });
    expect(nutritionRules.macroSplits).toEqual({
      weight_loss: { carbsPct: 40, proteinPct: 30, fatsPct: 30 },
      endurance: { carbsPct: 55, proteinPct: 20, fatsPct: 25 },
      hypertrophy: { carbsPct: 45, proteinPct: 30, fatsPct: 25 },
      strength: { carbsPct: 50, proteinPct: 30, fatsPct: 20 },
      general: { carbsPct: 45, proteinPct: 25, fatsPct: 30 },
    });
    expect(nutritionRules.protein.gramsPerKgFatFreeMass).toEqual({
      weight_loss: 2.7,
      hypertrophy: 2.0,
    });
    expect(nutritionRules.protein.gramsPerKgBodyweight).toEqual({
      weight_loss: 2.0,
      hypertrophy: 1.8,
      strength: 1.8,
      general: 1.6,
      endurance: 1.4,
    });
    expect(nutritionRules.protein.gramsPerKgBodyweightInDeficit).toBe(2.0);
    expect(nutritionRules.protein.referenceBmi).toBe(30);
    expect(nutritionRules.protein.maxCalorieShare).toBe(0.75);
    expect(nutritionRules.protein.minFatCalorieShare).toBe(0.15);
  });

  it('pins the weight note and forecast rules', () => {
    expect(nutritionRules.weightNote).toEqual({
      maxGapDays: 7,
      minChangeKg: 0.5,
      maxChangeShare: 0.03,
      maintenanceMarginKcal: 200,
      minLoggedDayShare: 0.5,
    });
    expect(nutritionRules.weightForecast).toEqual({
      windowDays: 28,
      minSpanDays: 14,
      minWeighIns: 4,
      maxWeighInAgeDays: 10,
      minWeeklyChangeKg: 0.1,
      reachedToleranceKg: 0.5,
      maxHorizonDays: 730,
    });
  });

  it('pins the meal review portion bounds', () => {
    expect(nutritionRules.mealReview).toEqual({ minPortionGrams: 1, maxPortionGrams: 9999 });
  });

  it('refuses meal review bounds that do not form a range', () => {
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.mealReview.minPortionGrams = 9999;
        })
      )
    ).toThrow();
  });

  it('pins the frequent foods window', () => {
    expect(nutritionRules.frequentFoods).toEqual({ lookbackDays: 90 });
    expect(nutritionRules.healthPrefill).toEqual({
      weightLookbackDays: 365,
      heightLookbackDays: 7300,
      bodyFatMaxAgeDays: 90,
      skipMaxWeightAgeDays: 90,
    });
  });

  it('pins the limits above which a mineral was saved in milligrams as grams', () => {
    expect(nutritionRules.mgAsGrams).toEqual({
      impossibleAboveG: { sodium: 40, potassium: 55, calcium: 45, cholesterol: 4 },
    });
  });

  it('refuses a sodium limit that pure salt would cross', () => {
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          raw.mgAsGrams.impossibleAboveG.sodium = 30;
        })
      )
    ).toThrow();
  });

  it('pins the limits of a stored vitamin or mineral, in the unit a person reads', () => {
    expect(nutritionRules.microCeilingPer100g).toEqual({
      sugar: 105,
      alcohol: 100,
      polyFat: 105,
      monounsaturatedFat: 105,
      saturatedFat: 105,
      transFat: 105,
      unsaturatedFat: 105,
      zinc: 200,
      vitaminK: 5000,
      vitaminC: 5000,
      vitaminB12: 1000,
      vitaminA: 60000,
      vitaminE: 600,
      thiamin: 200,
      selenium: 5000,
      vitaminB6: 300,
      pantothenicAcid: 200,
      niacin: 500,
      calcium: 10000,
      iodine: 500000,
      molybdenum: 10000,
      vitaminD: 1000,
      manganese: 300,
      magnesium: 5000,
      folicAcid: 10000,
      copper: 100,
      iron: 500,
      chromium: 5000,
      caffeine: 10000,
      cholesterol: 4000,
      phosphorus: 20000,
      chloride: 70000,
      folate: 10000,
      biotin: 2000,
      sodium: 40000,
      riboflavin: 200,
      potassium: 53000,
    });
    expect(nutritionRules.microRepair).toEqual({
      perServingFactor: 10,
      legacyZeroMinKeys: 25,
      impossibleMacrosAboveG: 105,
      oneXDiary: { macroToleranceShare: 0.15, macroSlackG: 0.6 },
      musclogSodiumAboveG: 5,
    });
  });

  it('refuses a nutrient without a stored limit', () => {
    expect(() =>
      parseNutritionRules(
        mutate((raw) => {
          delete raw.microCeilingPer100g.zinc;
        })
      )
    ).toThrow();
  });

  it('refuses a frequent foods window outside its bounds', () => {
    expect(() =>
      parseNutritionRules(mutate((raw) => (raw.frequentFoods.lookbackDays = 3)))
    ).toThrow();
    expect(() =>
      parseNutritionRules(mutate((raw) => (raw.frequentFoods.lookbackDays = 400)))
    ).toThrow();
  });

  it('pins the saved items limits', () => {
    expect(nutritionRules.savedItems).toEqual({
      maxItems: 10,
      maxCandidates: 100,
      maxNameChars: 80,
      maxPhraseChars: 200,
      maxGrams: 5000,
    });
  });

  it('pins the remembered food name limits', () => {
    expect(nutritionRules.foodAliases).toEqual({ maxPerTarget: 10, maxNameLength: 40 });
  });

  it('pins how AI nutrient estimates are asked for and limited', () => {
    expect(nutritionRules.nutrientEstimates).toEqual({
      foodsPerRequest: 8,
      smallModelFoodsPerRequest: 4,
      minKnownShare: 0.4,
      maxPer100g: {
        calcium: 7500,
        iron: 125,
        magnesium: 800,
        zinc: 95,
        vitaminC: 2000,
        vitaminE: 150,
        vitaminA: 30000,
        vitaminD: 320,
        vitaminK: 1800,
        vitaminB12: 100,
        folate: 2400,
      },
    });
  });

  it('pins the bundled food table matching rules', () => {
    const { words, ...rules } = nutritionRules.foodTable;

    expect(rules).toEqual({
      minWordShare: 0.6,
      sameFoodCalories: { differenceShare: 0.25, slackKcal: 25 },
      leadWordBonus: 0.12,
      leadWords: { singleWordHead: 3, longHead: 2 },
      extraWordPenalty: 0.06,
      extraWordCost: { rarityDivisor: 8, min: 0.2, max: 1 },
      unaskedHeadPenalty: 0.1,
      unaskedFormPenalty: 0.35,
      fatCuts: ['fat', 'separable fat'],
    });
    expect(Object.keys(words)).toEqual([
      'en',
      'es',
      'nl',
      'pt',
      'ru',
      'de',
      'fr',
      'it',
      'pl',
      'tr',
    ]);
    expect(words.en.dryWords).toEqual([
      'dry',
      'dried',
      'dehydrated',
      'uncooked',
      'unprepared',
      'condensed',
      'powder',
      'flour',
      'mix',
      'undiluted',
      'concentrate',
    ]);
  });

  it('pins the diet quality rules', () => {
    expect(nutritionRules.dietQuality).toEqual({
      windowDays: 7,
      minEligibleDays: 4,
      minDayCalories: 1000,
      minCoverageShare: 0.7,
      minJudgedPoints: 70,
      highCoveragePoints: 90,
      meaningfulChangePoints: 5,
      minMicrosTracked: 6,
      microCapRatio: 1,
      lowNutrientAlertShare: 0.5,
      minOpportunityLossPoints: 0.5,
      topMissingFoodsLimit: 3,
      aiEstimates: { noticeShare: 0.1, highCoverageMaxShare: 0.5 },
      weights: {
        fiber: 25,
        micros: 20,
        saturatedFat: 15,
        sodium: 20,
        sugar: 10,
        protein: 10,
      },
      thresholds: {
        fiberGramsPer1000Kcal: { zero: 0, full: 14 },
        saturatedFatPctEnergy: { full: 8, zero: 16 },
        sodiumMgPer1000Kcal: { full: 1100, zero: 2000 },
        sugarPctEnergy: { full: 10, zero: 25 },
        proteinGramsPerKg: {
          zero: 0,
          midpoint: 0.8,
          midpointWeightShare: 0.5,
          full: 1.6,
        },
        proteinPctEnergyFallback: { zero: 0, full: 15 },
      },
      bands: {
        strong: 80,
        solid: 60,
        moderate: 40,
      },
      microTargets: {
        age16To18: {
          male: {
            potassium: 3000,
            calcium: 1300,
            iron: 11,
            magnesium: 410,
            zinc: 11,
            vitaminA: 900,
            vitaminC: 75,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 75,
            vitaminB12: 2.4,
            folate: 400,
          },
          female: {
            potassium: 2300,
            calcium: 1300,
            iron: 15,
            magnesium: 360,
            zinc: 9,
            vitaminA: 700,
            vitaminC: 65,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 75,
            vitaminB12: 2.4,
            folate: 400,
          },
        },
        age19To30: {
          male: {
            potassium: 3400,
            calcium: 1000,
            iron: 8,
            magnesium: 400,
            zinc: 11,
            vitaminA: 900,
            vitaminC: 90,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 120,
            vitaminB12: 2.4,
            folate: 400,
          },
          female: {
            potassium: 2600,
            calcium: 1000,
            iron: 18,
            magnesium: 310,
            zinc: 8,
            vitaminA: 700,
            vitaminC: 75,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 90,
            vitaminB12: 2.4,
            folate: 400,
          },
        },
        age31To50: {
          male: {
            potassium: 3400,
            calcium: 1000,
            iron: 8,
            magnesium: 420,
            zinc: 11,
            vitaminA: 900,
            vitaminC: 90,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 120,
            vitaminB12: 2.4,
            folate: 400,
          },
          female: {
            potassium: 2600,
            calcium: 1000,
            iron: 18,
            magnesium: 320,
            zinc: 8,
            vitaminA: 700,
            vitaminC: 75,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 90,
            vitaminB12: 2.4,
            folate: 400,
          },
        },
        age51To70: {
          male: {
            potassium: 3400,
            calcium: 1000,
            iron: 8,
            magnesium: 420,
            zinc: 11,
            vitaminA: 900,
            vitaminC: 90,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 120,
            vitaminB12: 2.4,
            folate: 400,
          },
          female: {
            potassium: 2600,
            calcium: 1200,
            iron: 8,
            magnesium: 320,
            zinc: 8,
            vitaminA: 700,
            vitaminC: 75,
            vitaminD: 15,
            vitaminE: 15,
            vitaminK: 90,
            vitaminB12: 2.4,
            folate: 400,
          },
        },
        age71Plus: {
          male: {
            potassium: 3400,
            calcium: 1200,
            iron: 8,
            magnesium: 420,
            zinc: 11,
            vitaminA: 900,
            vitaminC: 90,
            vitaminD: 20,
            vitaminE: 15,
            vitaminK: 120,
            vitaminB12: 2.4,
            folate: 400,
          },
          female: {
            potassium: 2600,
            calcium: 1200,
            iron: 8,
            magnesium: 320,
            zinc: 8,
            vitaminA: 700,
            vitaminC: 75,
            vitaminD: 20,
            vitaminE: 15,
            vitaminK: 90,
            vitaminB12: 2.4,
            folate: 400,
          },
        },
      },
    });
  });

  it('pins the smart scale rules', () => {
    expect(nutritionRules.scale).toEqual({
      weightKg: { min: 20, max: 300 },
      impedanceOhm: { min: 150, max: 1200 },
      stability: {
        steadyFrames: 6,
        steadyMs: 2500,
        settlingMs: 4000,
        newWeighInPauseMs: 10_000,
        bodyMeasurementPatienceMs: 4000,
      },
      duplicate: {
        sameScaleWindowMinutes: 3,
        sameScaleDeltaKg: 0.1,
        metricWindowMinutes: 10,
        metricDeltaKg: 0.1,
        metricBodyFatDeltaPercent: 0.2,
        undoRepeatSeconds: 10,
      },
      household: {
        deltaKg: 3,
        deltaShare: 0.04,
        weeklyGrowthKg: 0.5,
        maxDeltaKg: 15,
        pendingPurgeDays: 7,
      },
      trainedMinActivityLevel: 4,
      memoryTimestampMaxAgeDays: 365,
    });
  });

  it('exports constants equal to the rules', () => {
    expect(MIN_CALORIES_FEMALE).toBe(1200);
    expect(MIN_CALORIES_MALE).toBe(1500);
    expect(UNDERWEIGHT_BMI).toBe(18.5);
    expect(PROTEIN_G_PER_KG_BODYWEIGHT).toEqual(nutritionRules.protein.gramsPerKgBodyweight);
    expect(PROTEIN_G_PER_KG_BODYWEIGHT_IN_DEFICIT).toBe(2.0);
    expect(MAX_PROTEIN_CALORIE_SHARE).toBe(0.75);
    expect(MIN_FAT_CALORIE_SHARE).toBe(0.15);
  });

  it.each([
    ['female minimum calories below range', (raw: any) => (raw.minCalories.female = 999)],
    ['macro split not summing to 100', (raw: any) => (raw.macroSplits.general.carbsPct = 50)],
    ['fats percentage below floor', (raw: any) => (raw.macroSplits.weight_loss.fatsPct = 14)],
    ['minimum fat share too low', (raw: any) => (raw.protein.minFatCalorieShare = 0.05)],
    ['underweight BMI too high', (raw: any) => (raw.underweightBmi = 25)],
    ['unknown top-level key', (raw: any) => (raw.surprise = true)],
    ['scale weight bounds inverted', (raw: any) => (raw.scale.weightKg.min = 400)],
    ['scale weight maximum below range', (raw: any) => (raw.scale.weightKg.max = 100)],
    ['scale impedance bounds inverted', (raw: any) => (raw.scale.impedanceOhm.min = 900)],
    ['household share at 100 percent', (raw: any) => (raw.scale.household.deltaShare = 1)],
    [
      'scale duplicate window not positive',
      (raw: any) => (raw.scale.duplicate.sameScaleWindowMinutes = 0),
    ],
    ['unknown scale key', (raw: any) => (raw.scale.surprise = true)],
    ['household weekly growth above bound', (raw: any) => (raw.scale.household.weeklyGrowthKg = 6)],
    ['household weekly growth negative', (raw: any) => (raw.scale.household.weeklyGrowthKg = -0.1)],
    ['household maximum delta below bound', (raw: any) => (raw.scale.household.maxDeltaKg = 4)],
    ['household maximum delta above bound', (raw: any) => (raw.scale.household.maxDeltaKg = 51)],
    ['stability steady frames below bound', (raw: any) => (raw.scale.stability.steadyFrames = 1)],
    ['stability pause below bound', (raw: any) => (raw.scale.stability.newWeighInPauseMs = 1000)],
    ['stability key removed from schema', (raw: any) => (raw.scale.stableRepeatMs = 1000)],
    [
      'body measurement patience below bound',
      (raw: any) => (raw.scale.stability.bodyMeasurementPatienceMs = 100),
    ],
    [
      'trained activity level above the scale',
      (raw: any) => (raw.scale.trainedMinActivityLevel = 6),
    ],
    ['undo repeat window not positive', (raw: any) => (raw.scale.duplicate.undoRepeatSeconds = 0)],
    [
      'household withinDays removed from schema',
      (raw: any) => (raw.scale.household.withinDays = 14),
    ],
    [
      'prefill weight lookback below bound',
      (raw: any) => (raw.healthPrefill.weightLookbackDays = 3),
    ],
    [
      'prefill height lookback not whole days',
      (raw: any) => (raw.healthPrefill.heightLookbackDays = 400.5),
    ],
    ['prefill body fat age below bound', (raw: any) => (raw.healthPrefill.bodyFatMaxAgeDays = 1)],
    [
      'prefill skip age beyond the weight lookback',
      (raw: any) => (raw.healthPrefill.skipMaxWeightAgeDays = 400),
    ],
    ['prefill key removed from schema', (raw: any) => (raw.healthPrefill.stepsLookbackDays = 30)],
    ['food alias count of zero', (raw: any) => (raw.foodAliases.maxPerTarget = 0)],
    ['food alias count above bound', (raw: any) => (raw.foodAliases.maxPerTarget = 51)],
    ['food alias name length below bound', (raw: any) => (raw.foodAliases.maxNameLength = 9)],
    ['food alias unknown key', (raw: any) => (raw.foodAliases.surprise = true)],
    [
      'minimum days above lookback',
      (raw: any) => {
        raw.historicalNutrition.minDaysWithNutrition = raw.historicalNutrition.lookbackDays + 1;
      },
    ],
    ['diet quality weights not summing to 100', (raw: any) => (raw.dietQuality.weights.fiber = 30)],
    [
      'diet quality minEligibleDays above windowDays',
      (raw: any) => (raw.dietQuality.minEligibleDays = raw.dietQuality.windowDays + 1),
    ],
    [
      'diet quality minJudgedPoints above highCoveragePoints',
      (raw: any) => (raw.dietQuality.minJudgedPoints = raw.dietQuality.highCoveragePoints + 1),
    ],
    ['food table minWordShare too low', (raw: any) => (raw.foodTable.minWordShare = 0.39)],
    [
      'food table inverted extra word cost',
      (raw: any) => {
        raw.foodTable.extraWordCost.min = 0.9;
        raw.foodTable.extraWordCost.max = 0.5;
      },
    ],
    ['food table unknown key', (raw: any) => (raw.foodTable.surprise = true)],
    [
      'food table dry word with a space',
      (raw: any) => raw.foodTable.words.en.dryWords.push('dry mix'),
    ],
    [
      'food table dry word with a capital',
      (raw: any) => raw.foodTable.words.fr.dryWords.push('Dry'),
    ],
    [
      'food table same food difference above half',
      (raw: any) => (raw.foodTable.sameFoodCalories.differenceShare = 0.51),
    ],
    [
      'nutrient estimates foodsPerRequest of 0',
      (raw: any) => (raw.nutrientEstimates.foodsPerRequest = 0),
    ],
    [
      'nutrient estimates minKnownShare above 1',
      (raw: any) => (raw.nutrientEstimates.minKnownShare = 1.01),
    ],
    [
      'nutrient estimates vitamin C ceiling of 0',
      (raw: any) => (raw.nutrientEstimates.maxPer100g.vitaminC = 0),
    ],
    [
      'diet quality AI noticeShare above 0.5',
      (raw: any) => (raw.dietQuality.aiEstimates.noticeShare = 0.51),
    ],
    [
      'diet quality AI highCoverageMaxShare below 0.2',
      (raw: any) => (raw.dietQuality.aiEstimates.highCoverageMaxShare = 0.19),
    ],
    [
      'diet quality AI highCoverageMaxShare above 0.9',
      (raw: any) => (raw.dietQuality.aiEstimates.highCoverageMaxShare = 0.91),
    ],
    [
      'diet quality AI noticeShare above highCoverageMaxShare',
      (raw: any) => {
        raw.dietQuality.aiEstimates.noticeShare = 0.4;
        raw.dietQuality.aiEstimates.highCoverageMaxShare = 0.3;
      },
    ],
    ['diet quality minDayCalories below 500', (raw: any) => (raw.dietQuality.minDayCalories = 499)],
    [
      'diet quality minCoverageShare below 0.5',
      (raw: any) => (raw.dietQuality.minCoverageShare = 0.49),
    ],
    [
      'diet quality minCoverageShare above 1',
      (raw: any) => (raw.dietQuality.minCoverageShare = 1.01),
    ],
    [
      'diet quality inverted fiberGramsPer1000Kcal',
      (raw: any) => {
        raw.dietQuality.thresholds.fiberGramsPer1000Kcal.zero = 10;
        raw.dietQuality.thresholds.fiberGramsPer1000Kcal.full = 10;
      },
    ],
    [
      'diet quality inverted saturatedFatPctEnergy',
      (raw: any) => {
        raw.dietQuality.thresholds.saturatedFatPctEnergy.full = 12;
        raw.dietQuality.thresholds.saturatedFatPctEnergy.zero = 12;
      },
    ],
    [
      'diet quality inverted sodiumMgPer1000Kcal',
      (raw: any) => {
        raw.dietQuality.thresholds.sodiumMgPer1000Kcal.full = 1500;
        raw.dietQuality.thresholds.sodiumMgPer1000Kcal.zero = 1500;
      },
    ],
    [
      'diet quality inverted sugarPctEnergy',
      (raw: any) => {
        raw.dietQuality.thresholds.sugarPctEnergy.full = 18;
        raw.dietQuality.thresholds.sugarPctEnergy.zero = 18;
      },
    ],
    [
      'diet quality invalid proteinGramsPerKg',
      (raw: any) => {
        raw.dietQuality.thresholds.proteinGramsPerKg.midpoint = 1.2;
        raw.dietQuality.thresholds.proteinGramsPerKg.full = 1.2;
      },
    ],
    [
      'diet quality inverted bands',
      (raw: any) => (raw.dietQuality.bands.solid = raw.dietQuality.bands.strong),
    ],
    ['a label check with no tolerance', (raw: any) => (raw.labelCheck.energyToleranceShare = 0)],
    [
      'a label lock that needs more frames than are kept',
      (raw: any) => Object.assign(raw.liveLabel, { windowFrames: 3, lockAfterFrames: 4 }),
    ],
    [
      'a single word as proof of garbled Cyrillic',
      (raw: any) => (raw.cyrillicLookalikes.minProofWords = 1),
    ],
    ['diet quality unknown key', (raw: any) => (raw.dietQuality.surprise = true)],
    [
      'diet quality out-of-range micronutrient target',
      (raw: any) => (raw.dietQuality.microTargets.age19To30.male.iron = 100),
    ],
  ])('rejects %s', (_label, change) => {
    expect(() => parseNutritionRules(mutate(change))).toThrow();
  });
});

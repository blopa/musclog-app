import { z } from 'zod';

import { MICRONUTRIENT_FORM_KEYS } from '@/constants/micronutrientFormKeys';
import rawNutritionRules from '@/data/rules/nutrition.json';

const macroSplit = z
  .strictObject({
    carbsPct: z.number().min(5).max(80),
    proteinPct: z.number().min(5).max(60),
    fatsPct: z.number().min(15).max(60),
  })
  .refine((split) => split.carbsPct + split.proteinPct + split.fatsPct === 100, {
    message: 'a macro split must add up to 100',
  });

const gramsPerKg = z.number().min(0.8).max(3.5);
const share = z.number().gt(0).lt(1);

const range = (minLow: number, minHigh: number, maxLow: number, maxHigh: number) =>
  z
    .strictObject({
      min: z.number().min(minLow).max(minHigh),
      max: z.number().min(maxLow).max(maxHigh),
    })
    .refine((bounds) => bounds.min < bounds.max, { message: 'min must be below max' });

const foodWord = z.string().regex(/^[a-z0-9%ßà-öø-ÿąćęłńśźżğışœа-яё]+$/);

const foodWordsSchema = z.strictObject({
  ignoredWords: z.array(foodWord).min(1),
  freeWords: z.array(foodWord).min(1),
  dryWords: z.array(foodWord).min(1),
  fatWords: z.array(foodWord).min(1),
  groupWords: z.array(foodWord).min(1),
});

const microTargetSetSchema = z.strictObject({
  potassium: z.number().min(1000).max(6000),
  calcium: z.number().min(500).max(2000),
  iron: z.number().min(4).max(30),
  magnesium: z.number().min(150).max(600),
  zinc: z.number().min(4).max(25),
  vitaminA: z.number().min(400).max(1500),
  vitaminC: z.number().min(30).max(200),
  vitaminD: z.number().min(5).max(50),
  vitaminE: z.number().min(5).max(30),
  vitaminK: z.number().min(30).max(250),
  vitaminB12: z.number().min(1).max(10),
  folate: z.number().min(200).max(800),
});

const sexMicroTargetPairSchema = z.strictObject({
  male: microTargetSetSchema,
  female: microTargetSetSchema,
});

const dietQualitySchema = z
  .strictObject({
    windowDays: z.number().int().min(3).max(28),
    minEligibleDays: z.number().int().min(1).max(28),
    minDayCalories: z.number().int().min(500).max(2000),
    minCoverageShare: z.number().min(0.5).max(1),
    minJudgedPoints: z.number().min(50).max(100),
    highCoveragePoints: z.number().min(70).max(100),
    meaningfulChangePoints: z.number().min(1).max(20),
    minMicrosTracked: z.number().int().min(3).max(12),
    microCapRatio: z.number().min(0.5).max(1.5),
    lowNutrientAlertShare: z.number().min(0.1).max(0.9),
    minOpportunityLossPoints: z.number().min(0).max(5),
    topMissingFoodsLimit: z.number().int().min(1).max(10),
    aiEstimates: z
      .strictObject({
        noticeShare: z.number().min(0).max(0.5),
        highCoverageMaxShare: z.number().min(0.2).max(0.9),
      })
      .refine((a) => a.noticeShare <= a.highCoverageMaxShare, {
        message: 'noticeShare cannot exceed highCoverageMaxShare',
      }),
    weights: z
      .strictObject({
        fiber: z.number().min(5).max(40),
        micros: z.number().min(5).max(40),
        saturatedFat: z.number().min(5).max(35),
        sodium: z.number().min(5).max(35),
        sugar: z.number().min(5).max(30),
        protein: z.number().min(5).max(30),
      })
      .refine((w) => w.fiber + w.micros + w.saturatedFat + w.sodium + w.sugar + w.protein === 100, {
        message: 'dietQuality weights must add up to 100',
      }),
    thresholds: z.strictObject({
      fiberGramsPer1000Kcal: z
        .strictObject({
          zero: z.number().min(0).max(10),
          full: z.number().min(5).max(30),
        })
        .refine((t) => t.zero < t.full, { message: 'fiber zero mark must be below full mark' }),
      saturatedFatPctEnergy: z
        .strictObject({
          full: z.number().min(3).max(15),
          zero: z.number().min(10).max(30),
        })
        .refine((t) => t.full < t.zero, {
          message: 'saturated fat full mark must be below zero mark',
        }),
      sodiumMgPer1000Kcal: z
        .strictObject({
          full: z.number().min(500).max(1800),
          zero: z.number().min(1200).max(3500),
        })
        .refine((t) => t.full < t.zero, { message: 'sodium full mark must be below zero mark' }),
      sugarPctEnergy: z
        .strictObject({
          full: z.number().min(2).max(20),
          zero: z.number().min(12).max(40),
        })
        .refine((t) => t.full < t.zero, { message: 'sugar full mark must be below zero mark' }),
      proteinGramsPerKg: z
        .strictObject({
          zero: z.number().min(0).max(0.5),
          midpoint: z.number().min(0.4).max(1.5),
          midpointWeightShare: z.number().gt(0).lt(1),
          full: z.number().min(1.0).max(2.5),
        })
        .refine((t) => t.zero < t.midpoint && t.midpoint < t.full, {
          message: 'protein g/kg marks must satisfy zero < midpoint < full',
        }),
      proteinPctEnergyFallback: z
        .strictObject({
          zero: z.number().min(0).max(10),
          full: z.number().min(8).max(30),
        })
        .refine((t) => t.zero < t.full, {
          message: 'protein fallback zero mark must be below full mark',
        }),
    }),
    bands: z
      .strictObject({
        strong: z.number().min(60).max(95),
        solid: z.number().min(40).max(85),
        moderate: z.number().min(20).max(70),
      })
      .refine((b) => b.moderate < b.solid && b.solid < b.strong, {
        message: 'dietQuality bands must satisfy moderate < solid < strong',
      }),
    microTargets: z.strictObject({
      age16To18: sexMicroTargetPairSchema,
      age19To30: sexMicroTargetPairSchema,
      age31To50: sexMicroTargetPairSchema,
      age51To70: sexMicroTargetPairSchema,
      age71Plus: sexMicroTargetPairSchema,
    }),
  })
  .refine((rules) => rules.minEligibleDays <= rules.windowDays, {
    message: 'minEligibleDays cannot exceed windowDays',
  })
  .refine((rules) => rules.minJudgedPoints <= rules.highCoveragePoints, {
    message: 'minJudgedPoints cannot exceed highCoveragePoints',
  });

const nutritionRulesSchema = z.strictObject({
  minCalories: z.strictObject({
    female: z.number().int().min(1000).max(3000),
    male: z.number().int().min(1000).max(3000),
    bmrShare: z.number().min(0.5).max(1),
  }),
  underweightBmi: z.number().min(15).max(21),
  macroSplits: z.strictObject({
    weight_loss: macroSplit,
    endurance: macroSplit,
    hypertrophy: macroSplit,
    strength: macroSplit,
    general: macroSplit,
  }),
  protein: z.strictObject({
    gramsPerKgFatFreeMass: z.strictObject({
      weight_loss: z.number().min(1).max(4),
      hypertrophy: z.number().min(1).max(4),
    }),
    gramsPerKgBodyweight: z.strictObject({
      weight_loss: gramsPerKg,
      hypertrophy: gramsPerKg,
      strength: gramsPerKg,
      general: gramsPerKg,
      endurance: gramsPerKg,
    }),
    gramsPerKgBodyweightInDeficit: gramsPerKg,
    referenceBmi: z.number().min(20).max(35),
    maxCalorieShare: z.number().min(0.3).max(0.9),
    minFatCalorieShare: z.number().min(0.1).max(0.4),
  }),
  savedItems: z.strictObject({
    maxItems: z.number().int().min(1).max(20),
    maxCandidates: z.number().int().min(1).max(500),
    maxNameChars: z.number().int().min(20).max(200),
    maxPhraseChars: z.number().int().min(50).max(500),
    maxGrams: z.number().min(500).max(20000),
  }),
  foodAliases: z.strictObject({
    maxPerTarget: z.number().int().min(1).max(50),
    maxNameLength: z.number().int().min(10).max(100),
  }),
  weightNote: z.strictObject({
    maxGapDays: z.number().int().min(1).max(14),
    minChangeKg: z.number().min(0.2).max(3),
    maxChangeShare: z.number().min(0.01).max(0.05),
    maintenanceMarginKcal: z.number().min(0).max(1000),
    minLoggedDayShare: z.number().min(0.25).max(1),
  }),
  weightForecast: z
    .strictObject({
      windowDays: z.number().int().min(14).max(180),
      minSpanDays: z.number().int().min(7).max(90),
      minWeighIns: z.number().int().min(2).max(30),
      maxWeighInAgeDays: z.number().int().min(1).max(60),
      minWeeklyChangeKg: z.number().min(0.02).max(1),
      reachedToleranceKg: z.number().min(0.1).max(3),
      maxHorizonDays: z.number().int().min(90).max(1825),
    })
    .refine((rules) => rules.minSpanDays < rules.windowDays, {
      message: 'minSpanDays must be below windowDays',
    }),
  mealTypeInference: z.strictObject({
    recentLogWindowMinutes: z.number().int().min(1).max(180),
    typicalHours: z.strictObject({
      breakfast: z.number().int().min(0).max(23),
      lunch: z.number().int().min(0).max(23),
      snack: z.number().int().min(0).max(23),
      dinner: z.number().int().min(0).max(23),
      other: z.number().int().min(0).max(23),
    }),
  }),
  mealGeneration: z.strictObject({
    minDescriptionLength: z.number().int().min(1).max(100),
  }),
  mgAsGrams: z.strictObject({
    impossibleAboveG: z.strictObject({
      sodium: z.number().min(39).max(100),
      potassium: z.number().min(53).max(100),
      calcium: z.number().min(41).max(100),
      cholesterol: z.number().min(3.5).max(20),
    }),
  }),
  microCeilingPer100g: z.record(z.enum(MICRONUTRIENT_FORM_KEYS), z.number().positive()),
  microRepair: z.strictObject({
    perServingFactor: z.number().min(2).max(20),
    legacyZeroMinKeys: z.number().int().min(10).max(30),
    impossibleMacrosAboveG: z.number().min(100).max(200),
    oneXDiary: z.strictObject({
      macroToleranceShare: share,
      macroSlackG: z.number().min(0).max(5),
    }),
    musclogSodiumAboveG: z.number().min(1).max(40),
  }),
  mealPlausibility: z.strictObject({
    negligibleKcal: z.number().positive(),
    energyToleranceShare: share,
    energySlackKcal: z.number().min(0),
    massToleranceShare: share,
    massSlackG: z.number().min(0),
    maxKcalPerGram: z.number().min(9).max(12),
    densitySlackKcal: z.number().min(0),
  }),
  nutrientEstimates: z.strictObject({
    foodsPerRequest: z.number().int().min(1).max(12),
    smallModelFoodsPerRequest: z.number().int().min(1).max(6),
    minKnownShare: z.number().gt(0).max(1),
    maxPer100g: z.strictObject({
      calcium: z.number().min(1000).max(40000),
      iron: z.number().min(30).max(500),
      magnesium: z.number().min(300).max(5000),
      zinc: z.number().min(20).max(500),
      vitaminC: z.number().min(200).max(5000),
      vitaminE: z.number().min(50).max(1000),
      vitaminA: z.number().min(5000).max(100000),
      vitaminD: z.number().min(50).max(1000),
      vitaminK: z.number().min(500).max(5000),
      vitaminB12: z.number().min(20).max(1000),
      folate: z.number().min(500).max(10000),
    }),
  }),
  foodTable: z.strictObject({
    minWordShare: z.number().min(0.4).max(1),
    sameFoodCalories: z.strictObject({
      differenceShare: z.number().min(0.05).max(0.5),
      slackKcal: z.number().min(0).max(60),
    }),
    leadWordBonus: z.number().min(0).max(0.5),
    leadWords: z.strictObject({
      singleWordHead: z.number().int().min(1).max(5),
      longHead: z.number().int().min(1).max(5),
    }),
    extraWordPenalty: z.number().min(0).max(0.3),
    extraWordCost: z
      .strictObject({
        rarityDivisor: z.number().min(1).max(20),
        min: z.number().min(0).max(1),
        max: z.number().min(0).max(2),
      })
      .refine((cost) => cost.min <= cost.max, { message: 'min cannot exceed max' }),
    unaskedHeadPenalty: z.number().min(0).max(0.5),
    unaskedFormPenalty: z.number().min(0).max(1),
    fatCuts: z.array(z.string().regex(/^[a-z ]+$/)).min(1),
    words: z.strictObject({
      en: foodWordsSchema,
      es: foodWordsSchema,
      nl: foodWordsSchema,
      pt: foodWordsSchema,
      ru: foodWordsSchema,
      de: foodWordsSchema,
      fr: foodWordsSchema,
      it: foodWordsSchema,
      pl: foodWordsSchema,
      tr: foodWordsSchema,
    }),
  }),
  historicalNutrition: z
    .strictObject({
      lookbackDays: z.number().int().min(7).max(90),
      minDaysWithNutrition: z.number().int().min(1),
      minWeightEntries: z.number().int().min(2).max(10),
    })
    .refine((rules) => rules.minDaysWithNutrition <= rules.lookbackDays, {
      message: 'minDaysWithNutrition cannot exceed lookbackDays',
    }),
  frequentFoods: z.strictObject({
    lookbackDays: z.number().int().min(7).max(365),
  }),
  healthPrefill: z
    .strictObject({
      weightLookbackDays: z.number().int().min(30).max(3650),
      heightLookbackDays: z.number().int().min(365).max(36_500),
      bodyFatMaxAgeDays: z.number().int().min(7).max(3650),
      skipMaxWeightAgeDays: z.number().int().min(7).max(3650),
    })
    .refine((rules) => rules.skipMaxWeightAgeDays <= rules.weightLookbackDays, {
      message: 'a weight too old to skip the screen cannot be older than the lookback',
    }),
  bodyLimits: z.strictObject({
    heightCm: range(50, 150, 200, 300),
    weightKg: range(10, 60, 150, 500),
    bodyFatPercent: range(1, 15, 40, 80),
  }),
  scale: z.strictObject({
    weightKg: range(10, 50, 150, 500),
    impedanceOhm: range(50, 300, 800, 3000),
    stability: z.strictObject({
      steadyFrames: z.number().int().min(2).max(30),
      steadyMs: z.number().int().min(500).max(10_000),
      settlingMs: z.number().int().min(500).max(15_000),
      newWeighInPauseMs: z.number().int().min(2000).max(60_000),
      bodyMeasurementPatienceMs: z.number().int().min(1000).max(15_000),
    }),
    duplicate: z.strictObject({
      sameScaleWindowMinutes: z.number().min(0.5).max(30),
      sameScaleDeltaKg: z.number().min(0.01).max(1),
      metricWindowMinutes: z.number().min(0.5).max(60),
      metricDeltaKg: z.number().min(0.01).max(1),
      metricBodyFatDeltaPercent: z.number().min(0.01).max(2),
      undoRepeatSeconds: z.number().int().min(1).max(120),
    }),
    household: z.strictObject({
      deltaKg: z.number().min(1).max(20),
      deltaShare: share,
      weeklyGrowthKg: z.number().min(0).max(5),
      maxDeltaKg: z.number().min(5).max(50),
      pendingPurgeDays: z.number().int().min(1).max(60),
    }),
    trainedMinActivityLevel: z.number().int().min(1).max(5),
    memoryTimestampMaxAgeDays: z.number().int().min(1).max(3650),
  }),
  photoRouting: z
    .strictObject({
      labelMinNutrients: z.number().int().min(2).max(6),
      labelMinAmounts: z.number().int().min(1).max(10),
      unsureMinNutrients: z.number().int().min(1).max(5),
      unsureMinWords: z.number().int().min(5).max(200),
    })
    .refine((rules) => rules.unsureMinNutrients <= rules.labelMinNutrients, {
      message: 'an unsure photo cannot need more nutrients than a label',
    }),
  chineseReader: z.strictObject({
    minUnnamedFigures: z.number().int().min(1).max(20),
  }),
  liveLabel: z
    .strictObject({
      windowFrames: z.number().int().min(3).max(60),
      lockAfterFrames: z.number().int().min(1).max(10),
      stuckAfterFrames: z.number().int().min(4).max(120),
      maxMacroG: z.number().min(100).max(1000),
    })
    .refine((rules) => rules.lockAfterFrames <= rules.windowFrames, {
      message: 'a lock cannot need more frames than the window holds',
    }),
  cyrillicLookalikes: z.strictObject({
    minProofWords: z.number().int().min(2).max(5),
  }),
  labelCheck: z.strictObject({
    energyToleranceShare: z.number().gt(0).max(0.2),
    energyToleranceKcal: z.number().min(1).max(20),
    servingRatioTolerance: z.number().gt(0).max(0.2),
  }),
  mealReview: z
    .strictObject({
      minPortionGrams: z.number().min(1).max(100),
      maxPortionGrams: z.number().min(100).max(100_000),
    })
    .refine((rules) => rules.minPortionGrams < rules.maxPortionGrams, {
      message: 'minPortionGrams must be below maxPortionGrams',
    }),
  dietQuality: dietQualitySchema,
});

export type NutritionRules = z.infer<typeof nutritionRulesSchema>;
export type DietQualityRules = NutritionRules['dietQuality'];
export type DietQualityMicroTargetSet = z.infer<typeof microTargetSetSchema>;

export function parseNutritionRules(input: unknown): NutritionRules {
  return nutritionRulesSchema.parse(input);
}

export const nutritionRules = parseNutritionRules(rawNutritionRules);

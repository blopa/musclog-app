import { z } from 'zod';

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
  mealPlausibility: z.strictObject({
    negligibleKcal: z.number().positive(),
    energyToleranceShare: share,
    energySlackKcal: z.number().min(0),
    massToleranceShare: share,
    massSlackG: z.number().min(0),
    maxKcalPerGram: z.number().min(9).max(12),
    densitySlackKcal: z.number().min(0),
    maxSodiumMgPerGram: z.number().min(100).max(1000),
    maxPotassiumMgPerGram: z.number().min(100).max(1000),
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
  mealReview: z
    .strictObject({
      minPortionGrams: z.number().min(1).max(100),
      maxPortionGrams: z.number().min(100).max(100_000),
    })
    .refine((rules) => rules.minPortionGrams < rules.maxPortionGrams, {
      message: 'minPortionGrams must be below maxPortionGrams',
    }),
});

export type NutritionRules = z.infer<typeof nutritionRulesSchema>;

export function parseNutritionRules(input: unknown): NutritionRules {
  return nutritionRulesSchema.parse(input);
}

export const nutritionRules = parseNutritionRules(rawNutritionRules);

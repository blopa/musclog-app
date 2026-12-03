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
  mealPlausibility: z.strictObject({
    negligibleKcal: z.number().positive(),
    energyToleranceShare: share,
    energySlackKcal: z.number().min(0),
    massToleranceShare: share,
    massSlackG: z.number().min(0),
    maxKcalPerGram: z.number().min(9).max(12),
    densitySlackKcal: z.number().min(0),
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
});

export type NutritionRules = z.infer<typeof nutritionRulesSchema>;

export function parseNutritionRules(input: unknown): NutritionRules {
  return nutritionRulesSchema.parse(input);
}

export const nutritionRules = parseNutritionRules(rawNutritionRules);

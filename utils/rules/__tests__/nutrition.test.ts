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

  it('pins the smart scale rules', () => {
    expect(nutritionRules.scale).toEqual({
      weightKg: { min: 20, max: 300 },
      impedanceOhm: { min: 150, max: 1200 },
      stableRepeatMs: 1000,
      duplicate: {
        sameScaleWindowMinutes: 3,
        sameScaleDeltaKg: 0.1,
        metricWindowMinutes: 10,
        metricDeltaKg: 0.1,
        metricBodyFatDeltaPercent: 0.2,
      },
      household: { deltaKg: 3, deltaShare: 0.04, withinDays: 14, pendingPurgeDays: 7 },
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
    [
      'minimum days above lookback',
      (raw: any) => {
        raw.historicalNutrition.minDaysWithNutrition = raw.historicalNutrition.lookbackDays + 1;
      },
    ],
  ])('rejects %s', (_label, change) => {
    expect(() => parseNutritionRules(mutate(change))).toThrow();
  });
});

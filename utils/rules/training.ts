import { z } from 'zod';

import rawTrainingRules from '@/data/rules/training.json';

const perUnit = <T extends z.ZodType>(value: T) =>
  z.strictObject({ metric: value, imperial: value });

const ascending = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value > values[index - 1]);

const trainingRulesSchema = z.strictObject({
  load: z.strictObject({
    barWeight: perUnit(z.number().min(0).max(100)),
    weightIncrement: perUnit(z.number().gt(0).max(25)),
    plates: perUnit(z.array(z.number().gt(0).max(100)).min(1)),
    commercialPlateCount: z.number().int().min(2),
    noGymBarStep: perUnit(z.number().gt(0).max(25)),
    noGymFineStep: perUnit(z.number().gt(0).max(25)),
    legacyInputStep: z.number().gt(0).max(25),
  }),
  planGeneration: z.strictObject({
    minDescriptionLength: z.number().int().min(1).max(100),
  }),
  bodyweight: z.strictObject({
    defaultRepCeiling: z.number().int().min(1).max(200),
    wholeBodyRepCeiling: z.number().int().min(1).max(200),
    wholeBodyLoadMultiplier: z.number().gt(0).max(1.5),
  }),
  warmup: z.strictObject({
    ramp: z
      .array(
        z.strictObject({
          fraction: z.number().gt(0).lt(1),
          reps: z.number().int().min(1).max(30),
        })
      )
      .min(1)
      .refine((ramp) => ascending(ramp.map(({ fraction }) => fraction)), {
        message: 'warm-up fractions must increase',
      }),
    emptyBarReps: z.number().int().min(1).max(50),
    emptyBarMinRampRatio: z.number().min(1),
    skipBelowBarRatio: z.number().min(1),
    maxFractionOfWorking: z.number().gt(0).max(1),
    restSeconds: z.number().int().min(0).max(600),
  }),
  templateSetDefaults: z.strictObject({
    sets: z.number().int().min(1).max(20),
    reps: z.number().int().min(1).max(200),
    restSeconds: z.number().int().min(0).max(3600),
  }),
  rest: z
    .strictObject({
      defaultSeconds: z.number().int().min(1),
      minSeconds: z.number().int().min(1),
      maxSeconds: z.number().int().max(3600),
      stepSeconds: z.number().int().min(1),
      getReadySeconds: z.number().int().min(0).max(60),
    })
    .refine(
      (rest) => rest.minSeconds <= rest.defaultSeconds && rest.defaultSeconds <= rest.maxSeconds,
      { message: 'rest seconds must satisfy min <= default <= max' }
    ),
  restGame: z
    .strictObject({
      qteMinMs: z.number().positive(),
      qteMaxMs: z.number().positive(),
      ringStartScale: z.number().min(1.5).max(5),
      ringWarnMs: z.number().positive(),
      ringLeadMinMs: z.number().positive(),
      ringLeadMaxMs: z.number().positive(),
      goodWindowMinMs: z.number().positive(),
      goodWindowMaxMs: z.number().positive(),
      perfectShare: z.number().gt(0).max(1),
      fastAscentMs: z.number().positive(),
      missStallMs: z.number().positive(),
      slowAscentMs: z.number().positive(),
      gapMs: z.number().positive(),
      struggleAmplitudeMs: z.number().positive().max(200),
      struggleCycleMs: z.number().positive(),
    })
    .refine(
      (v) =>
        v.qteMinMs <= v.qteMaxMs &&
        v.ringLeadMinMs <= v.ringLeadMaxMs &&
        v.goodWindowMinMs <= v.goodWindowMaxMs &&
        v.fastAscentMs < v.slowAscentMs &&
        v.ringLeadMaxMs + v.ringWarnMs <= v.qteMinMs &&
        (v.ringStartScale - 1) * v.goodWindowMaxMs < v.ringLeadMinMs
    ),
  strength: z.strictObject({
    tiers: z
      .strictObject({
        novice: z.number().gt(0),
        intermediate: z.number().gt(0),
        advanced: z.number().gt(0),
        elite: z.number().gt(0),
      })
      .refine(
        (tiers) => ascending([tiers.novice, tiers.intermediate, tiers.advanced, tiers.elite]),
        {
          message: 'strength tiers must increase',
        }
      ),
    maxE1rmReps: z.number().int().min(1).max(30),
    femaleFactors: z.strictObject({
      legs: z.number().min(0.3).max(1),
      upper: z.number().min(0.3).max(1),
      default: z.number().min(0.3).max(1),
    }),
  }),
  substitution: z.strictObject({
    sameFamily: z.number().int(),
    sameMuscleGroup: z.number().int(),
    sameMechanic: z.number().int(),
    sameEquipment: z.number().int(),
    recentlyUsed: z.number().int(),
    disliked: z.number().int().max(0),
  }),
  frequentExercises: z.strictObject({
    lookbackDays: z.number().int().min(7).max(365),
    halfLifeDays: z.number().int().min(1).max(365),
  }),
  workoutVoice: z.strictObject({
    confidenceThreshold: z.number().gt(0).lt(1),
  }),
  shortSession: z.strictObject({
    quickMaxExercises: z.number().int().min(1).max(20),
    preparationSeconds: z.number().int().min(0).max(3600),
    setupSeconds: z.number().int().min(0).max(3600),
    setExecutionSeconds: z.number().int().min(0).max(3600),
    compoundRestSeconds: z.number().int().min(0).max(3600),
    isolationRestSeconds: z.number().int().min(0).max(3600),
    timeBudgetMinutes: z
      .array(z.number().int().positive().max(180))
      .min(1)
      .refine((budgets) => ascending(budgets), { message: 'time budgets must increase' }),
  }),
  comebackMilestones: z.strictObject({
    weekShares: z
      .array(z.number().min(0).max(1))
      .min(1)
      .refine((shares) => ascending(shares), { message: 'week shares must increase' }),
    activityTargets: z
      .array(z.number().int().positive().max(1000))
      .min(1)
      .refine((targets) => ascending(targets), {
        message: 'comeback activity targets must increase',
      }),
  }),
  trainingBalance: z
    .strictObject({
      windowWeeks: z.number().int().min(1).max(12),
      baselineWeeks: z.number().int().min(1).max(12),
      maxLookbackWeeks: z.number().int().min(1).max(52),
      recentDays: z.number().int().min(7).max(90),
      minSessions: z.number().int().min(1).max(30),
      minTrainedWeeks: z.number().int().min(1).max(12),
      minIncludedGroups: z.number().int().min(1).max(10),
      spread: z.strictObject({
        points: z.number().int().min(0).max(100),
        fullShareOfAverage: z.number().gt(0).max(1),
      }),
      sets: z.strictObject({
        points: z.number().int().min(0).max(100),
        fullWeeklySets: z
          .strictObject({
            beginner: z.number().gt(0).max(20),
            intermediate: z.number().gt(0).max(20),
            advanced: z.number().gt(0).max(20),
          })
          .refine((marks) => ascending([marks.beginner, marks.intermediate, marks.advanced]), {
            message: 'training balance weekly sets must increase with experience',
          }),
      }),
      lifts: z.strictObject({
        points: z.number().int().min(0).max(100),
        fullRatio: z.number().gt(0).max(1),
        zeroRatio: z.number().gt(0).lt(1),
        cutAllowance: z.number().min(0).max(0.2),
        minComparable: z.number().int().min(1).max(10),
        maxReps: z.number().int().min(1).max(30),
      }),
      activity: z.strictObject({
        bonusPoints: z.number().int().min(0).max(20),
        weeklyMinutes: z.number().int().min(1).max(1000),
        runMinuteWeight: z.number().min(1).max(3),
      }),
      bands: z
        .strictObject({
          strong: z.number().int().min(1).max(100),
          solid: z.number().int().min(1).max(100),
          moderate: z.number().int().min(1).max(100),
        })
        .refine((bands) => ascending([bands.moderate, bands.solid, bands.strong]), {
          message: 'training balance bands must increase',
        }),
    })
    .refine((v) => v.spread.points + v.sets.points + v.lifts.points === 100, {
      message: 'training balance points must add up to 100',
    })
    .refine((v) => v.lifts.zeroRatio < v.lifts.fullRatio, {
      message: 'the zero lift ratio must be below the full one',
    })
    .refine((v) => v.lifts.cutAllowance < v.lifts.zeroRatio, {
      message: 'the cut allowance must stay below the zero lift ratio',
    })
    .refine((v) => v.minTrainedWeeks <= v.windowWeeks && v.windowWeeks <= v.maxLookbackWeeks, {
      message: 'training balance weeks must satisfy minTrained <= window <= lookback',
    }),
  assumedProfile: z.strictObject({
    bodyWeightKg: z.number().min(30).max(150),
    heightCm: z.number().min(100).max(250),
    gender: z.enum(['male', 'female', 'other']),
    activityLevel: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    fitnessGoal: z.enum(['hypertrophy', 'strength', 'endurance', 'weight_loss', 'general']),
    liftingExperience: z.enum(['beginner', 'intermediate', 'advanced']),
  }),
});

export type TrainingRules = z.infer<typeof trainingRulesSchema>;

export function parseTrainingRules(input: unknown): TrainingRules {
  return trainingRulesSchema.parse(input);
}

export const trainingRules = parseTrainingRules(rawTrainingRules);

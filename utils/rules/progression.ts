import { z } from 'zod';

import rawProgressionRules from '@/data/rules/progression.json';

const loadFactor = z.number().min(0.3).max(1);

export const COMEBACK_WEEK_BOUNDS = { min: 4, max: 12 };
const comebackWeeks = z.number().int().min(COMEBACK_WEEK_BOUNDS.min).max(COMEBACK_WEEK_BOUNDS.max);
const breakLength = z.enum(['under1m', '1to3m', '3to6m', 'over6m']);

const comebackSchema = z
  .strictObject({
    rampWeeks: comebackWeeks,
    rampWeeksByBreakLength: z.strictObject({
      under1m: comebackWeeks,
      '1to3m': comebackWeeks,
      '3to6m': comebackWeeks,
      over6m: comebackWeeks,
    }),
    defaultWorkoutDays: z.number().int().min(1).max(4),
    nutritionLoggingDays: z.number().int().min(1).max(7),
    maxLoadFactor: z.number().min(0.5).max(1),
    baseLoadFactor: z.strictObject({
      under1m: loadFactor,
      '1to3m': loadFactor,
      '3to6m': loadFactor,
      over6m: loadFactor,
    }),
    defaultBreakLength: breakLength,
    longBreakLengths: z.array(breakLength),
    rampTargetRir: z.array(z.number().int().min(0).max(9)),
    recoveryTargetRir: z.number().int().min(0).max(9),
    recoveryDays: z.number().int().min(1).max(28),
    maintenanceDays: z.number().int().min(7).max(84),
    maintenanceEarlyReviewWeeks: z.number().int().min(0).max(12),
    graduationGraceDays: z.number().int().min(0).max(28),
    rampLoadStep: z.array(z.number().min(0).max(1)),
    maxWorkingSetsByWeek: z.array(z.number().int().min(1).nullable()),
    lowEnergyWeek1MaxWorkingSets: z.number().int().min(1),
    offerMinGapDays: z.number().int().min(7).max(90),
  })
  .refine(
    (comeback) =>
      comeback.rampTargetRir.length === comeback.rampWeeks &&
      comeback.rampLoadStep.length === comeback.rampWeeks &&
      comeback.maxWorkingSetsByWeek.length === comeback.rampWeeks,
    { message: 'every per-week list must have rampWeeks entries' }
  )
  .refine(
    (comeback) =>
      Object.values(comeback.baseLoadFactor).every((factor) => factor <= comeback.maxLoadFactor),
    { message: 'a base load factor cannot exceed maxLoadFactor' }
  );

const freshStartTrackLimits = z
  .strictObject({
    floor: z.number().int().min(1).max(7),
    cap: z.number().int().min(1).max(7),
    max: z.number().int().min(1).max(7),
  })
  .refine((limits) => limits.floor <= limits.cap && limits.cap <= limits.max, {
    message: 'floor, cap and max must be in ascending order',
  });

const freshStartSchema = z
  .strictObject({
    startDay: z.number().int().min(1).max(31),
    firstMondayMinDay: z.number().int().min(1).max(7),
    joinedDays: z.number().int().min(0).max(56),
    lookbackEndDay: z.number().int().min(1).max(31),
    lookbackWeeks: z.number().int().min(2).max(26),
    establishedWeeks: z.number().int().min(1).max(26),
    trainingDaysPerEstablishedWeek: z.number().int().min(1).max(7),
    foodDaysPerEstablishedWeek: z.number().int().min(1).max(7),
    suggestionMinWeeks: z.number().int().min(1).max(26),
    training: freshStartTrackLimits,
    food: freshStartTrackLimits,
    defaultReminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  })
  .refine((rules) => rules.establishedWeeks <= rules.lookbackWeeks, {
    message: 'establishedWeeks cannot exceed lookbackWeeks',
  })
  .refine((rules) => rules.suggestionMinWeeks <= rules.lookbackWeeks, {
    message: 'suggestionMinWeeks cannot exceed lookbackWeeks',
  });

const progressionRulesSchema = z.strictObject({
  setProgression: z.strictObject({
    compoundBaseReps: z.number().int().min(1).max(30),
    isolationBaseReps: z.number().int().min(1).max(40),
    repRangeHalfWidth: z.number().int().min(0).max(10),
    strengthPlanReps: z.number().int().min(1).max(15),
    maxLoadStepShare: z.number().gt(0).lt(1),
    deloadShare: z.number().min(0.01).max(0.5),
  }),
  setAdjustment: z.strictObject({
    targetRepsInReserve: z.number().int().min(0).max(5),
  }),
  weeklyTraining: z.strictObject({
    minRatedSets: z.number().int().min(1).max(50),
    grindingAverageRir: z.number().min(0).max(3),
    minDeloadedExercises: z.number().int().min(1).max(10),
    lighterWeekInterval: z.number().int().min(2).max(26),
    lighterWeekTargetRir: z.number().int().min(0).max(9),
    disruptedShare: z.number().gt(0).lt(1),
  }),
  weeklyReview: z.strictObject({
    minFoodDays: z.number().int().min(1).max(7),
    minWeightEntries: z.number().int().min(1).max(7),
    largeChangeShare: z.number().min(0.01).max(1),
  }),
  comeback: comebackSchema,
  freshStart: freshStartSchema,
});

export type ProgressionRules = z.infer<typeof progressionRulesSchema>;

export function parseProgressionRules(input: unknown): ProgressionRules {
  return progressionRulesSchema.parse(input);
}

export const progressionRules = parseProgressionRules(rawProgressionRules);

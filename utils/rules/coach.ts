import { z } from 'zod';

import rawCoachRules from '@/data/rules/coach.json';

export const COACH_DATA_LABELS = [
  'today_food',
  'food_history',
  'lift_history',
  'recent_training',
  'muscle_load',
  'plan',
  'body',
  'goals',
  'review_state',
  'app_help',
] as const;

const share = z.number().gt(0).lt(1);
const count = z.number().int().min(1).max(50);
const score = z.number().min(0).max(1);
const label = z.enum(COACH_DATA_LABELS);

const coachRulesSchema = z
  .strictObject({
    routing: z.strictObject({
      labelThreshold: score,
      labelThresholdOverrides: z.partialRecord(z.enum([...COACH_DATA_LABELS, 'none']), score),
      maxLabels: z.number().int().min(1).max(COACH_DATA_LABELS.length),
      followUpMaxWords: z.number().int().min(0).max(20),
      followUpMode: z.enum(['carry', 'twoTurns']),
    }),
    budget: z.strictObject({
      historyShare: share,
      replyShare: share,
      minDataChars: z.number().int().min(0).max(4000),
      fixedPromptChars: z.number().int().min(0).max(4000),
      cloudFixedPromptChars: z.number().int().min(0).max(20000),
    }),
    prompt: z.strictObject({ cantSeeRule: z.boolean() }),
    periodReview: z.strictObject({
      maxDays: z.number().int().min(7).max(366),
      onDeviceMaxDays: z.number().int().min(1).max(31),
      maxWorkouts: z.number().int().min(1).max(100),
      onDeviceMaxWorkouts: z.number().int().min(1).max(20),
    }),
    priority: z.array(label),
    retrieval: z.strictObject({
      foodHistoryDefaultDays: z.number().int().min(1).max(31),
      dateMaxDaysAgo: z.number().int().min(7).max(365),
      planExercises: count,
      foodDayMaxItems: count,
      liftSessionsLong: count,
      liftSessionsShort: count,
      recentTrainingLong: count,
      recentTrainingShort: count,
      muscleLoadTopLong: count,
      muscleLoadTopShort: count,
      appHelpTopKLong: count,
      appHelpTopKShort: count,
      appHelpMinScore: score,
      exerciseMinScore: score,
      exerciseMinMargin: score,
      exerciseSingleWordMinChars: z.number().int().min(1).max(20),
    }),
  })
  .refine(
    (rules) =>
      new Set(rules.priority).size === COACH_DATA_LABELS.length &&
      COACH_DATA_LABELS.every((name) => rules.priority.includes(name)),
    { message: 'priority must list every data label exactly once' }
  )
  .refine((rules) => rules.budget.historyShare + rules.budget.replyShare < 0.9, {
    message: 'history and reply shares must leave room for data',
  })
  .refine(
    (rules) =>
      rules.retrieval.liftSessionsShort <= rules.retrieval.liftSessionsLong &&
      rules.retrieval.recentTrainingShort <= rules.retrieval.recentTrainingLong &&
      rules.retrieval.muscleLoadTopShort <= rules.retrieval.muscleLoadTopLong &&
      rules.retrieval.appHelpTopKShort <= rules.retrieval.appHelpTopKLong,
    { message: 'a short form cannot hold more than its long form' }
  );

export type CoachDataLabel = (typeof COACH_DATA_LABELS)[number];

export type CoachRules = z.infer<typeof coachRulesSchema>;

export function parseCoachRules(input: unknown): CoachRules {
  return coachRulesSchema.parse(input);
}

export const coachRules = parseCoachRules(rawCoachRules);

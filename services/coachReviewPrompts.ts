import { formatAppInteger } from 'platework/src/utils/formatAppNumber';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { MealType } from '@/database/models/NutritionLog';
import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { DEFAULT_LANG } from '@/lang/lang';
import {
  type FoodTotals,
  readFoodEntries,
  sumNutrients,
  withNutrients,
} from '@/services/foodWindow';
import { getNutritionPeriodData, getWorkoutsPeriodJson } from '@/services/periodPromptData';
import { formatLocalCalendarDayIso, parseLocalCalendarDate } from '@/utils/calendarDate';
import type { CoachContextSource } from '@/utils/coachContext/contextSources';
import { MEAL_TYPE_ORDER } from '@/utils/mealTypes';
import {
  type PeriodReviewAreas,
  periodReviewLimits,
  periodReviewStart,
} from '@/utils/periodReviewRange';
import {
  getPersonaSystemPrompt,
  getUserDetailsPrompt,
  type InsightPromptOptions,
  nutritionPeriodLines,
} from '@/utils/prompts';
import type { ProviderPolicy } from '@/utils/providerPolicy';

type ReviewPromptOptions = Pick<InsightPromptOptions, 'context' | 'provider'>;

function macroLine(language: string, macros: FoodTotals): string {
  const amount = (value: number) => formatAppInteger(language, Math.round(value));

  return `Calories ${amount(macros.calories)} kcal | Protein ${amount(macros.protein)}g | Net carbs ${amount(macros.carbs)}g | Fat ${amount(macros.fat)}g | Fiber ${amount(macros.fiber)}g`;
}

async function targetMacroLine(
  language: string,
  goal: NonNullable<Awaited<ReturnType<typeof NutritionGoalService.getCurrent>>>,
  date: Date
): Promise<string> {
  const target = (await NutritionTargetService.resolve(goal, date)) ?? goal;

  return macroLine(language, {
    calories: target.totalCalories,
    protein: target.protein,
    carbs: target.carbs,
    fat: target.fats,
    fiber: target.fiber,
  });
}

export type DiaryScope = { mealType: MealType; groupId?: string };

export type ReviewPrompt = { prompt: string; sources: CoachContextSource[] };

export const getDiaryCritiquePrompt = async (
  date: string,
  meal: DiaryScope | undefined,
  language: string = DEFAULT_LANG,
  { context, provider }: ReviewPromptOptions = {}
): Promise<ReviewPrompt> => {
  const dateObj = parseLocalCalendarDate(date);
  const [user, nutritionGoal, intuitiveEatingMode, entries] = await Promise.all([
    UserService.getCurrentUser(),
    NutritionGoalService.getCurrent(),
    SettingsService.get(SETTINGS.intuitiveEatingMode),
    readFoodEntries(dateObj, dateObj),
  ]);
  const userDetails = await getUserDetailsPrompt(user, nutritionGoal?.eatingPhase ?? undefined);
  const asked = meal
    ? entries.filter(
        ({ log }) => log.type === meal.mealType && (!meal.groupId || log.groupId === meal.groupId)
      )
    : entries;
  const counted = intuitiveEatingMode ? [] : await Promise.all(asked.map(withNutrients));

  const foods = await Promise.all(
    asked.map(async ({ log }, index) => {
      const [name, grams] = await Promise.all([log.getDisplayName(), log.getGramWeight()]);
      const nutrients = counted[index]?.nutrients;
      const figures = [
        grams > 0 ? `${formatAppInteger(language, Math.round(grams))}g` : '',
        nutrients ? `${formatAppInteger(language, Math.round(nutrients.calories))} kcal` : '',
      ]
        .filter(Boolean)
        .join(', ');

      return { mealType: log.type, line: figures ? `- ${name} (${figures})` : `- ${name}` };
    })
  );
  const meals = MEAL_TYPE_ORDER.flatMap((mealType) => {
    const inMeal = foods.filter((food) => food.mealType === mealType);

    return inMeal.length === 0 ? [] : [`${mealType}:`, ...inMeal.map((food) => food.line)];
  });

  const scope = meal ? 'meal' : 'whole day of eating';
  const targetsLine =
    !intuitiveEatingMode && nutritionGoal
      ? `Daily targets: ${await targetMacroLine(language, nutritionGoal, dateObj)}`
      : '';
  const inProgress = !meal && date === formatLocalCalendarDayIso(new Date());
  const instruction = intuitiveEatingMode
    ? `Please give concise, constructive qualitative feedback on this ${scope}: variety, balance, satiety and habits, without mentioning calorie or macro figures, and 1–2 practical suggestions. Be encouraging.`
    : `Please give concise, constructive feedback on this ${scope}: how it sits against the daily targets, its balance, and 1–2 practical suggestions that fit the user's goal. Be encouraging.`;

  const prompt = [
    await getPersonaSystemPrompt(language, context, provider),
    meal
      ? `The user wants feedback on the ${meal.mealType} they logged on ${date}.`
      : `The user wants feedback on everything they logged on ${date}.`,
    inProgress
      ? 'That day is today and is not over, so do not treat what is still missing as a shortfall.'
      : '',
    ...(userDetails ? [userDetails] : []),
    targetsLine,
    'Logged food:',
    ...meals,
    intuitiveEatingMode
      ? ''
      : `${meal ? 'Meal' : 'Day'} totals: ${macroLine(language, sumNutrients(counted))}`,
    instruction,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    prompt,
    sources: [
      { kind: 'profile' },
      meal ? { kind: 'meal' } : { kind: 'foodDay', day: date, itemized: true },
    ],
  };
};

export const getPeriodReviewPrompt = async (
  startDate: string,
  endDate: string,
  areas: PeriodReviewAreas,
  language: string,
  { context, provider, policy }: ReviewPromptOptions & { policy: ProviderPolicy }
): Promise<ReviewPrompt> => {
  const { maxDays, maxWorkouts } = periodReviewLimits(policy);
  const from = periodReviewStart(startDate, endDate, maxDays);
  const [user, nutritionGoal, intuitiveEatingMode] = await Promise.all([
    UserService.getCurrentUser(),
    NutritionGoalService.getCurrent(),
    SettingsService.get(SETTINGS.intuitiveEatingMode),
  ]);
  const userDetails = await getUserDetailsPrompt(user, nutritionGoal?.eatingPhase ?? undefined);

  const targetsLine =
    areas.nutrition && !intuitiveEatingMode && nutritionGoal
      ? `Current daily targets: ${await targetMacroLine(language, nutritionGoal, new Date())}`
      : '';

  const sources: CoachContextSource[] = [{ kind: 'profile' }];
  let workouts: string[] = [];
  if (areas.training) {
    const { workoutsJson, cappedAt } = await getWorkoutsPeriodJson(
      from,
      endDate,
      language,
      maxWorkouts
    );
    workouts = [
      cappedAt
        ? `Workouts (only the ${maxWorkouts} most recent, back to ${cappedAt}; there are earlier workouts in the range that are not listed, so do not count those days as missed):`
        : 'Workouts (every workout in the range):',
      '```json',
      workoutsJson,
      '```',
    ];
    sources.push({ kind: 'workoutDays', from: cappedAt ?? from, to: endDate });
  }

  let nutrition: string[] = [];
  if (areas.nutrition) {
    nutrition = nutritionPeriodLines(
      await getNutritionPeriodData(from, endDate, intuitiveEatingMode),
      intuitiveEatingMode
    );
    sources.push({ kind: 'foodDays', from, to: endDate, days: null }, { kind: 'body' });
  }

  const subject = [areas.training ? 'training' : null, areas.nutrition ? 'eating' : null]
    .filter(Boolean)
    .join(' and ');

  const prompt = [
    await getPersonaSystemPrompt(language, context, provider),
    `Please review the user's ${subject} from ${from} to ${endDate}: what went well, what stands out, and 1–3 practical next steps that fit their goal. A day missing from the data was not logged; it does not mean nothing was eaten or done. A day marked fasted was an intentional fast.`,
    from === startDate
      ? ''
      : `The user is looking at a longer period; only the days from ${from} are included, so say which days your review covers.`,
    ...(userDetails ? [userDetails] : []),
    targetsLine,
    ...workouts,
    ...nutrition,
  ]
    .filter(Boolean)
    .join('\n');

  return { prompt, sources };
};

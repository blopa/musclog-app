import { NutritionGoalService } from '@/database/services/NutritionGoalService';
import { NutritionTargetService } from '@/database/services/NutritionTargetService';
import { SettingsService } from '@/database/services/SettingsService';
import { UserService } from '@/database/services/UserService';
import { DEFAULT_LANG } from '@/lang/lang';
import {
  type FoodTotals,
  readFoodEntries,
  readNutrients,
  sumNutrients,
} from '@/services/foodWindow';
import { MEAL_TYPE_ORDER } from '@/utils/mealTypes';

import { formatLocalCalendarDayIso, parseLocalCalendarDate } from './calendarDate';
import { formatAppInteger } from './formatAppNumber';
import { clampReviewStart, type PeriodReviewAreas, periodReviewLimits } from './periodReviewRange';
import {
  getNutritionPeriodData,
  getPersonaSystemPrompt,
  getUserDetailsPrompt,
  getWorkoutsPeriodJson,
  type InsightPromptOptions,
} from './prompts';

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

export const getDayCritiquePrompt = async (
  date: string,
  language: string = DEFAULT_LANG,
  { context, provider }: ReviewPromptOptions = {}
): Promise<string> => {
  const dateObj = parseLocalCalendarDate(date);
  const [user, nutritionGoal, intuitiveEatingMode, entries] = await Promise.all([
    UserService.getCurrentUser(),
    NutritionGoalService.getCurrent(),
    SettingsService.getIntuitiveEatingMode(),
    readFoodEntries(dateObj, dateObj),
  ]);
  const userDetails = await getUserDetailsPrompt(user, nutritionGoal?.eatingPhase ?? undefined);
  const counted = intuitiveEatingMode ? [] : await readNutrients(entries);
  const listed = intuitiveEatingMode
    ? entries.map(({ log }) => ({ log, nutrients: null }))
    : counted;

  const foods = await Promise.all(
    listed.map(async ({ log, nutrients }) => ({
      mealType: log.type,
      name: await log.getDisplayName(),
      nutrients,
    }))
  );
  const meals = MEAL_TYPE_ORDER.flatMap((mealType) => {
    const inMeal = foods.filter((food) => food.mealType === mealType);

    return inMeal.length === 0
      ? []
      : [
          `${mealType}:`,
          ...inMeal.map((food) =>
            food.nutrients
              ? `- ${food.name} (${formatAppInteger(language, Math.round(food.nutrients.calories))} kcal)`
              : `- ${food.name}`
          ),
        ];
  });

  const targetsLine =
    !intuitiveEatingMode && nutritionGoal
      ? `Daily targets: ${await targetMacroLine(language, nutritionGoal, dateObj)}`
      : '';
  const inProgress = date === formatLocalCalendarDayIso(new Date());
  const instruction = intuitiveEatingMode
    ? 'Please give concise, constructive qualitative feedback on this whole day of eating: variety, balance, satiety and habits, without mentioning calorie or macro figures, and 1–2 practical suggestions. Be encouraging.'
    : "Please give concise, constructive feedback on this whole day of eating: how it compares with the daily targets, the balance across meals, and 1–2 practical suggestions that fit the user's goal. Be encouraging.";

  return [
    await getPersonaSystemPrompt(language, context, provider),
    `The user wants feedback on everything they logged on ${date}.`,
    inProgress
      ? 'That day is today and is not over, so do not treat what is still missing as a shortfall.'
      : '',
    ...(userDetails ? [userDetails] : []),
    targetsLine,
    'Logged food:',
    ...meals,
    intuitiveEatingMode ? '' : `Day totals: ${macroLine(language, sumNutrients(counted))}`,
    instruction,
  ]
    .filter(Boolean)
    .join('\n');
};

export const getPeriodReviewPrompt = async (
  startDate: string,
  endDate: string,
  areas: PeriodReviewAreas,
  language: string = DEFAULT_LANG,
  { context, provider }: ReviewPromptOptions = {}
): Promise<{ prompt: string; from: string }> => {
  const { maxDays, maxWorkouts } = periodReviewLimits(provider);
  const from = clampReviewStart(startDate, endDate, maxDays);
  const [user, nutritionGoal, intuitiveEatingMode] = await Promise.all([
    UserService.getCurrentUser(),
    NutritionGoalService.getCurrent(),
    SettingsService.getIntuitiveEatingMode(),
  ]);
  const userDetails = await getUserDetailsPrompt(user, nutritionGoal?.eatingPhase ?? undefined);

  const targetsLine =
    areas.nutrition && !intuitiveEatingMode && nutritionGoal
      ? `Current daily targets: ${await targetMacroLine(language, nutritionGoal, new Date())}`
      : '';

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
  }

  let nutrition: string[] = [];
  if (areas.nutrition) {
    const { nutritionData, metricsData } = await getNutritionPeriodData(
      parseLocalCalendarDate(from),
      parseLocalCalendarDate(endDate),
      intuitiveEatingMode
    );
    nutrition = [
      'Weight and fat percentage metrics:',
      '```json',
      metricsData,
      '```',
      intuitiveEatingMode ? 'Daily logged meals:' : 'Daily nutrition aggregates:',
      '```json',
      nutritionData,
      '```',
    ];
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

  return { prompt, from };
};

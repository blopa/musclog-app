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
import { foodToday } from '@/utils/foodDay';
import { MEAL_TYPE_ORDER } from '@/utils/mealTypes';
import {
  type PeriodReviewAreas,
  periodReviewLimits,
  periodReviewStart,
} from '@/utils/periodReviewRange';
import { promptLabel } from '@/utils/promptLabel';
import {
  getPersonaSystemPrompt,
  getUserDetailsPrompt,
  type InsightPromptOptions,
  nutritionPeriodLines,
} from '@/utils/prompts';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';
import type { ProviderPolicy } from '@/utils/providerPolicy';

type ReviewPromptOptions = Pick<InsightPromptOptions, 'context' | 'provider'>;

function macroLine(language: string, macros: FoodTotals): string {
  const amount = (value: number) => formatAppInteger(language, Math.round(value));

  return promptText(prompts.reviews.macroLine, {
    calories: amount(macros.calories),
    protein: amount(macros.protein),
    carbs: amount(macros.carbs),
    fat: amount(macros.fat),
    fiber: amount(macros.fiber),
  });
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
        grams > 0 ? `${formatAppInteger(language, Math.round(grams))}${promptUnit('g')}` : '',
        nutrients
          ? `${formatAppInteger(language, Math.round(nutrients.calories))} ${promptUnit('kcal')}`
          : '',
      ]
        .filter(Boolean)
        .join(', ');

      return { mealType: log.type, line: figures ? `- ${name} (${figures})` : `- ${name}` };
    })
  );
  const meals = MEAL_TYPE_ORDER.flatMap((mealType) => {
    const inMeal = foods.filter((food) => food.mealType === mealType);

    return inMeal.length === 0
      ? []
      : [
          `${promptLabel(prompts.coachContext.shared.mealTypes, mealType)}:`,
          ...inMeal.map((food) => food.line),
        ];
  });

  const { diary } = prompts.reviews;
  const scope = meal ? diary.scopeMeal : diary.scopeDay;
  const targetsLine =
    !intuitiveEatingMode && nutritionGoal
      ? promptText(diary.dailyTargets, {
          macros: await targetMacroLine(language, nutritionGoal, dateObj),
        })
      : '';
  const inProgress = !meal && date === formatLocalCalendarDayIso(foodToday());
  const instruction = promptText(
    intuitiveEatingMode ? diary.instructionIntuitive : diary.instructionMacros,
    { scope }
  );

  const prompt = [
    await getPersonaSystemPrompt(language, context, provider),
    meal
      ? promptText(diary.requestMeal, {
          mealType: promptLabel(prompts.coachContext.shared.mealTypes, meal.mealType),
          date,
        })
      : promptText(diary.requestDay, { date }),
    inProgress ? diary.dayInProgress : '',
    ...(userDetails ? [userDetails] : []),
    targetsLine,
    diary.loggedFood,
    ...meals,
    intuitiveEatingMode
      ? ''
      : promptText(meal ? diary.mealTotals : diary.dayTotals, {
          macros: macroLine(language, sumNutrients(counted)),
        }),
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

  const { period } = prompts.reviews;
  const targetsLine =
    areas.nutrition && !intuitiveEatingMode && nutritionGoal
      ? promptText(period.currentTargets, {
          macros: await targetMacroLine(language, nutritionGoal, new Date()),
        })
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
        ? promptText(period.cappedWorkouts, { count: maxWorkouts, cappedAt })
        : period.allWorkouts,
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

  const subjects = [
    areas.training ? period.subjectTraining : null,
    areas.nutrition ? period.subjectEating : null,
  ].filter(Boolean);
  const subject = subjects.length > 1 ? period.subjectBoth : subjects.join('');

  const prompt = [
    await getPersonaSystemPrompt(language, context, provider),
    promptText(period.request, { subject, from, to: endDate }),
    from === startDate ? '' : promptText(period.clamped, { from }),
    ...(userDetails ? [userDetails] : []),
    targetsLine,
    ...workouts,
    ...nutrition,
  ]
    .filter(Boolean)
    .join('\n');

  return { prompt, sources };
};

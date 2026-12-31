import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import {
  BODY_MONTH,
  DIARY_DAY,
  GOALS,
  monthOfDay,
  ONLY_KEY,
  PROFILE,
} from '../../../../utils/cloud/documentKeys';
import type { DocumentRows } from '../../../../utils/cloud/documentRows';
import { oneDecimal } from '../rows';
import type { AssistantScope } from './assistants';
import { fastedDaysIn, weighInsIn } from './body';
import { weighInOut } from './bodyTools';
import { dayTotals, describeDay, type EatenNutrients, liveLogs, rounded, sumOf } from './diary';
import { dayField, foodOut, nutrientsOut } from './fields';
import { daysAfter, daysBetween, type Person, readNamed, todayOf } from './person';
import { fromKg, type Preferences, preferencesIn } from './preferences';
import { targetsOn } from './targets';
import { addTool, type ToolGate } from './toolbox';
import { Workouts } from './workouts';
import { sessionOut } from './workoutTools';

const MAX_DAYS = 31;
const MAX_SESSIONS = 2 * MAX_DAYS;
const MAX_SESSIONS_PER_DAY = 5;
const GOALS_PLACE = { kind: GOALS, key: ONLY_KEY } as const;
const PROFILE_PLACE = { kind: PROFILE, key: ONLY_KEY } as const;

const GET_DAY = z.object({
  day: dayField.optional().describe('YYYY-MM-DD. Leave out for today'),
});

const GET_SUMMARY = z.object({
  days: z.number().int().min(1).max(MAX_DAYS).default(7),
  last_day: dayField
    .optional()
    .describe('YYYY-MM-DD, included. Leave out for yesterday, the last complete day'),
});

const HIDDEN_CALORIES =
  'This person hides calorie and macro figures in Musclog. Do not mention those numbers unless they ask for them.';

function targetsOut(
  day: string,
  goals: DocumentRows,
  { timeZone }: Person,
  { hidesCalories }: Preferences
) {
  const targets = hidesCalories ? null : targetsOn(day, goals, timeZone);

  return targets
    ? {
        ...nutrientsOut(rounded(targets)),
        note: targets.isRecalculatedDaily
          ? 'Musclog adjusts these every day, so the app may show slightly different targets.'
          : undefined,
      }
    : undefined;
}

const share = (total: EatenNutrients, days: number): EatenNutrients => ({
  calories: total.calories / days,
  protein: total.protein / days,
  netCarbs: total.netCarbs / days,
  fat: total.fat / days,
  fiber: total.fiber / days,
});

const average = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

export function addReportTools(server: McpServer, gate: ToolGate, person: Person): void {
  const workouts = new Workouts(person.documents);
  const may = (scope: AssistantScope) => person.scopes.includes(scope);

  addTool(server, gate, {
    name: 'get_day',
    title: 'Read a day',
    description:
      'One day of the person: food with totals and targets, weigh-ins and workouts, as far as they allowed it. Read it before you answer about a day or change an entry.',
    does: 'read',
    input: GET_DAY,
    run: async ({ day = todayOf(person) }) => {
      const month = monthOfDay(day);
      const [rowsOf, sessions] = await Promise.all([
        readNamed(person, {
          profile: PROFILE_PLACE,
          ...(may('food')
            ? { diary: { kind: DIARY_DAY, key: day } as const, goals: GOALS_PLACE }
            : {}),
          ...(may('body') ? { body: { kind: BODY_MONTH, key: month } as const } : {}),
        }),
        may('workouts') ? workouts.between(day, day, MAX_SESSIONS_PER_DAY) : [],
      ]);
      const preferences = preferencesIn(rowsOf('profile'));
      const { weightUnit } = preferences;
      const diary = describeDay(day, rowsOf('diary'));

      return {
        day,
        is_today: day === todayOf(person),
        note: preferences.hidesCalories && may('food') ? HIDDEN_CALORIES : undefined,
        food: may('food')
          ? {
              totals: nutrientsOut(diary.totals),
              targets: targetsOut(day, rowsOf('goals'), person, preferences),
              entries: diary.entries.map(foodOut),
            }
          : undefined,
        weigh_ins: may('body')
          ? weighInsIn(month, rowsOf('body'))
              .filter((weighIn) => weighIn.day === day)
              .map((weighIn) => weighInOut(weighIn, weightUnit))
          : undefined,
        weight_unit: weightUnit,
        workouts: may('workouts')
          ? sessions.map((session) => sessionOut(session, weightUnit))
          : undefined,
      };
    },
  });

  addTool(server, gate, {
    name: 'get_summary',
    title: 'Summarize days',
    description:
      'How a week or a month went: average food per logged day against the targets, the weight trend and the training done, as far as the person allowed it. Days without any food logged are left out of the averages.',
    does: 'read',
    input: GET_SUMMARY,
    run: async ({ days, last_day: last = daysAfter(todayOf(person), -1) }) => {
      const first = daysAfter(last, 1 - days);
      const range = daysBetween(first, last);
      const months = [...new Set(range.map(monthOfDay))];
      const needsBody = may('body') || may('food');
      const [rowsOf, sessions] = await Promise.all([
        readNamed<string>(person, {
          profile: PROFILE_PLACE,
          ...(may('food') ? { goals: GOALS_PLACE } : {}),
          ...(may('food')
            ? Object.fromEntries(range.map((day) => [day, { kind: DIARY_DAY, key: day } as const]))
            : {}),
          ...(needsBody
            ? Object.fromEntries(
                months.map((month) => [month, { kind: BODY_MONTH, key: month } as const])
              )
            : {}),
        }),
        may('workouts') ? workouts.between(first, last, MAX_SESSIONS) : [],
      ]);
      const preferences = preferencesIn(rowsOf('profile'));
      const { weightUnit } = preferences;
      const logged = range.filter((day) => liveLogs(rowsOf(day)).length > 0);
      const fasted = preferences.countsFastedDays
        ? months
            .flatMap((month) => fastedDaysIn(rowsOf(month)))
            .filter((day) => range.includes(day) && !logged.includes(day))
        : [];
      const totals = logged.map((day) => dayTotals(rowsOf(day)));
      const countedDays = logged.length + new Set(fasted).size;
      const weighIns = months
        .flatMap((month) => weighInsIn(month, rowsOf(month)))
        .filter(({ day }) => day >= first && day <= last);
      const weights = weighIns.map(({ kg }) => kg);

      return {
        first_day: first,
        last_day: last,
        includes_unfinished_today: last >= todayOf(person) || undefined,
        note: preferences.hidesCalories && may('food') ? HIDDEN_CALORIES : undefined,
        food: may('food')
          ? {
              days_logged: logged.length,
              fasting_days: new Set(fasted).size || undefined,
              average_per_day:
                countedDays > 0
                  ? nutrientsOut(rounded(share(sumOf(totals), countedDays)))
                  : undefined,
              targets: targetsOut(last, rowsOf('goals'), person, preferences),
              days: logged.map((day, index) => {
                const { calories, protein } = totals[index] as EatenNutrients;
                return {
                  day,
                  calories_kcal: oneDecimal(calories),
                  protein_g: oneDecimal(protein),
                };
              }),
            }
          : undefined,
        weight_unit: weightUnit,
        body_weight: may('body')
          ? {
              weigh_ins: weighIns.map(({ day, kg }) => ({ day, weight: fromKg(kg, weightUnit) })),
              average: weights.length > 0 ? fromKg(average(weights), weightUnit) : undefined,
              change:
                weights.length > 1
                  ? fromKg((weights.at(-1) as number) - (weights[0] as number), weightUnit)
                  : undefined,
            }
          : undefined,
        training: may('workouts')
          ? {
              workouts: sessions.length,
              volume: fromKg(
                sessions.reduce((sum, { volumeKg }) => sum + volumeKg, 0),
                weightUnit
              ),
              sessions: sessions.map((session) => ({
                day: session.day,
                name: session.name,
                minutes: session.minutes ?? undefined,
                volume: session.volumeKg > 0 ? fromKg(session.volumeKg, weightUnit) : undefined,
                distance_km: session.distanceKm ?? undefined,
                exercises: session.exercises.map(({ name }) => name),
              })),
            }
          : undefined,
      };
    },
  });
}

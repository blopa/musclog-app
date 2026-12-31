import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { ONLY_KEY, PROFILE } from '../../../../utils/cloud/documentKeys';
import { dayField } from './fields';
import { daysAfter, type Person, readNamed, todayOf } from './person';
import { fromKg, preferencesIn, type WeightUnit } from './preferences';
import { containsEveryWord, plain } from './textMatch';
import { addTool, type ToolGate } from './toolbox';
import { type DoneExercise, type Session, Workouts } from './workouts';

const MAX_SESSIONS = 20;
const FIRST_DAY = '1970-01-01';

const GET_WORKOUTS = z.object({
  exercise: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .optional()
    .describe('Only this exercise, in English for a built-in one, such as "bench press"'),
  before_day: dayField
    .optional()
    .describe('YYYY-MM-DD. Only older workouts, to look further back. Leave out for the newest'),
  limit: z.number().int().min(1).max(MAX_SESSIONS).default(10).describe('Workouts to look through'),
});

const setOut = (unit: WeightUnit) => (set: DoneExercise['sets'][number]) => ({
  weight: fromKg(set.kg, unit),
  reps: set.reps,
  reps_in_reserve: set.repsInReserve,
});

const exerciseOut = (unit: WeightUnit) => (exercise: DoneExercise) => ({
  name: exercise.name,
  notes: exercise.notes || undefined,
  sets: exercise.sets.map(setOut(unit)),
});

export const sessionOut = (session: Session, unit: WeightUnit) => ({
  day: session.day,
  time: session.time,
  name: session.name,
  activity: session.activity || undefined,
  distance_km: session.distanceKm ?? undefined,
  minutes: session.minutes ?? undefined,
  notes: session.notes || undefined,
  volume: session.volumeKg > 0 ? fromKg(session.volumeKg, unit) : undefined,
  exercises: session.exercises.map(exerciseOut(unit)),
});

export function addWorkoutTools(server: McpServer, gate: ToolGate, person: Person): void {
  const workouts = new Workouts(person.documents);

  addTool(server, gate, {
    name: 'get_workouts',
    title: 'Read workouts',
    description:
      'The finished workouts of the person, newest first, or the history of one exercise. Shows working sets only, without warm-ups. A weight of 0 means body weight only.',
    does: 'read',
    input: GET_WORKOUTS,
    run: async ({ exercise, before_day: before, limit }) => {
      const until = before ? daysAfter(before, -1) : daysAfter(todayOf(person), 1);
      const [rowsOf, sessions] = await Promise.all([
        readNamed(person, { profile: { kind: PROFILE, key: ONLY_KEY } }),
        workouts.between(FIRST_DAY, until, limit),
      ]);
      const { weightUnit } = preferencesIn(rowsOf('profile'));
      const wanted = exercise && plain(exercise);
      const shown = wanted
        ? sessions
            .map((session) => ({
              ...session,
              exercises: session.exercises.filter(({ name }) =>
                containsEveryWord(plain(name), wanted)
              ),
            }))
            .filter(({ exercises }) => exercises.length > 0)
        : sessions;

      return {
        weight_unit: weightUnit,
        workouts: shown.map((session) => sessionOut(session, weightUnit)),
        looked_back_to: sessions.at(-1)?.day,
        may_have_older: sessions.length === limit,
      };
    },
  });
}

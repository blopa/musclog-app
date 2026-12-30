import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { ContextText } from '@/utils/coachContext/types';
import { prompts, promptText } from '@/utils/promptText';
import { promptUnit } from '@/utils/promptUnit';

export type RecentWorkoutExercise = {
  name: string;
  loaded: boolean;
  topSet: { weight: number; reps: number } | null;
};

export type RecentWorkout = {
  day: Date;
  name: string;
  durationMinutes: number | null;
  volume: number;
  exercises: RecentWorkoutExercise[];
};

export type RecentTrainingInput = {
  unit: 'kg' | 'lbs';
  workouts: RecentWorkout[];
  shortCount: number;
};

function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

function exerciseText(exercise: RecentWorkoutExercise, unit: string): string {
  if (!exercise.topSet) {
    return exercise.name;
  }

  const { weight, reps } = exercise.topSet;
  const top = exercise.loaded
    ? `${oneDecimal(weight)} ${unit} x ${reps}`
    : promptText(prompts.coachContext.recentTraining.repsOnly, { reps });

  return promptText(prompts.coachContext.recentTraining.exerciseTopSet, {
    name: exercise.name,
    set: top,
  });
}

function shortLine(workout: RecentWorkout, unit: string): string {
  return promptText(prompts.coachContext.recentTraining.shortLine, {
    day: coachDayLabel(workout.day),
    name: workout.name,
    volume: Math.round(workout.volume),
    unit,
  });
}

function longLine(workout: RecentWorkout, unit: string): string {
  const duration =
    workout.durationMinutes === null
      ? ''
      : promptText(prompts.coachContext.recentTraining.duration, {
          minutes: workout.durationMinutes,
        });
  const exercises = workout.exercises.map((exercise) => exerciseText(exercise, unit)).join('; ');
  const detail = exercises
    ? promptText(prompts.coachContext.recentTraining.exercises, { exercises })
    : '';

  return promptText(prompts.coachContext.recentTraining.longLine, {
    day: coachDayLabel(workout.day),
    name: workout.name,
    volume: Math.round(workout.volume),
    unit,
    duration,
    exercises: detail,
  });
}

export function formatRecentTraining(input: RecentTrainingInput): ContextText | null {
  if (input.workouts.length === 0) {
    return null;
  }

  const heading = prompts.coachContext.recentTraining.heading;

  return {
    short: [
      heading,
      ...input.workouts.slice(0, input.shortCount).map((w) => shortLine(w, promptUnit(input.unit))),
    ].join('\n'),
    long: [heading, ...input.workouts.map((w) => longLine(w, promptUnit(input.unit)))].join('\n'),
  };
}

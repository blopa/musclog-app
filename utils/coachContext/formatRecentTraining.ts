import { coachDayLabel } from '@/utils/coachContext/dayLabel';
import type { FormattedBlock } from '@/utils/coachContext/formatLiftHistory';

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
  const top = exercise.loaded ? `${oneDecimal(weight)} ${unit} x ${reps}` : `${reps} reps`;

  return `${exercise.name} top set ${top}`;
}

function shortLine(workout: RecentWorkout, unit: string): string {
  return `- ${coachDayLabel(workout.day)}, ${workout.name}: volume ${Math.round(workout.volume)} ${unit}.`;
}

function longLine(workout: RecentWorkout, unit: string): string {
  const duration = workout.durationMinutes === null ? '' : `, ${workout.durationMinutes} min`;
  const exercises = workout.exercises.map((exercise) => exerciseText(exercise, unit)).join('; ');
  const detail = exercises ? ` Exercises: ${exercises}.` : '';

  return `- ${coachDayLabel(workout.day)}, ${workout.name} (volume ${Math.round(workout.volume)} ${unit}${duration}).${detail}`;
}

export function formatRecentTraining(input: RecentTrainingInput): FormattedBlock | null {
  if (input.workouts.length === 0) {
    return null;
  }

  const heading = 'Recent completed workouts (from the app, newest first):';

  return {
    short: [
      heading,
      ...input.workouts.slice(0, input.shortCount).map((w) => shortLine(w, input.unit)),
    ].join('\n'),
    long: [heading, ...input.workouts.map((w) => longLine(w, input.unit))].join('\n'),
  };
}

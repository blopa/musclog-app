import { buildOpenLinkSteps } from '@/utils/openLinkInstructions';
import { prompts, promptText } from '@/utils/promptText';

import {
  EXERCISE_CATALOGUE_URL,
  MAX_EXERCISES_PER_WORKOUT,
  MAX_WORKOUTS,
  PLAN_EXAMPLE_URL,
  PLAN_MAJOR,
  PLAN_SCHEMA_ID,
  PLAN_SCHEMA_URL,
} from './contract';

export const WORKOUT_INSTRUCTIONS_REVISION = 5;

export const WORKOUT_PLAN_FILE_NAME = 'musclog-workout-plan.json';

const SHAPE = JSON.stringify({
  schema: PLAN_SCHEMA_ID,
  version: PLAN_MAJOR,
  title: '…',
  workouts: [{ name: '…', exercises: [{ exerciseSlug: 'Barbell_Squat', sets: 3, reps: 8 }] }],
});

/**
 * Short on purpose: the catalogue and the schema are links, so the whole text fits in the address
 * that opens ChatGPT or Claude (`EXTERNAL_URL_MAX_CHARS`) and a person can read what they send.
 */
export function buildWorkoutPlanInstructions({ language }: { language: string }): string {
  return [
    promptText(prompts.workoutPlanHandoff.instructions, {
      revision: WORKOUT_INSTRUCTIONS_REVISION,
      schemaId: PLAN_SCHEMA_ID,
      major: PLAN_MAJOR,
      language,
      catalogueUrl: EXERCISE_CATALOGUE_URL,
      schemaUrl: PLAN_SCHEMA_URL,
      exampleUrl: PLAN_EXAMPLE_URL,
      shape: SHAPE,
      maxWorkouts: MAX_WORKOUTS,
      maxExercises: MAX_EXERCISES_PER_WORKOUT,
    }),
    ...buildOpenLinkSteps({ kind: 'workout', fileName: WORKOUT_PLAN_FILE_NAME, firstStep: 2 }),
  ].join('\n');
}

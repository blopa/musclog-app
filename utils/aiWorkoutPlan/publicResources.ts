import { z } from 'zod';

import { englishPrompts } from '@/utils/promptText';

/* eslint-disable no-relative-import-paths/no-relative-import-paths -- jiti, which loads this file for scripts/generate-ai-resources.js, does not apply the @/ alias to a .json import */
import exercisesData from '../../data/exercisesData.json';
import exercisesEnUS from '../../data/exercisesEnUS.json';
/* eslint-enable no-relative-import-paths/no-relative-import-paths */
import {
  EXERCISE_CATALOGUE_PATH,
  PLAN_EXAMPLE_PATH,
  PLAN_MAJOR,
  PLAN_SCHEMA_ID,
  PLAN_SCHEMA_PATH,
  PLAN_SCHEMA_URL,
  planDocumentSchema,
} from './contract';

export const EXERCISE_CATALOGUE_ID = 'musclog-exercise-catalogue';
export const EXERCISE_CATALOGUE_VERSION = 1;
export const EXERCISE_CATALOGUE_FILE_NAME = 'musclog-exercises.json';
export const PLAN_SCHEMA_FILE_NAME = 'musclog-workout-plan.schema.json';

const exampleText = englishPrompts.workoutPlanHandoff.example;

export const PLAN_EXAMPLE: z.input<typeof planDocumentSchema> = {
  schema: PLAN_SCHEMA_ID,
  version: PLAN_MAJOR,
  title: exampleText.title,
  description: exampleText.description,
  difficulty: 'intermediate',
  weekdays: ['monday', 'tuesday', 'thursday', 'friday'],
  workouts: [
    {
      name: exampleText.upperName,
      exercises: [
        {
          exerciseSlug: 'Barbell_Bench_Press_-_Medium_Grip',
          sets: 4,
          reps: 8,
          minReps: 6,
          restSeconds: 150,
        },
        {
          exerciseSlug: 'Bent_Over_Barbell_Row',
          sets: 4,
          reps: 10,
          minReps: 8,
          restSeconds: 120,
          notes: exampleText.note,
        },
        { exerciseSlug: 'Dumbbell_Bicep_Curl', sets: 3, reps: 12, supersetGroup: 'A' },
        {
          exerciseSlug: 'Triceps_Pushdown',
          sets: 3,
          reps: 12,
          restSeconds: 60,
          supersetGroup: 'A',
        },
      ],
    },
    {
      name: exampleText.lowerName,
      exercises: [
        { exerciseSlug: 'Barbell_Squat', sets: 4, reps: 8, restSeconds: 180 },
        { exerciseSlug: 'Romanian_Deadlift', sets: 3, reps: 10, restSeconds: 120 },
        { exerciseSlug: 'Leg_Press', sets: 3, reps: 12 },
      ],
    },
  ],
};

export function buildPlanJsonSchema(): Record<string, unknown> {
  const generated = z.toJSONSchema(planDocumentSchema, { io: 'input' }) as Record<string, unknown>;
  const properties = { ...(generated.properties as Record<string, unknown>) };
  properties.schema = { const: PLAN_SCHEMA_ID };
  properties.version = { const: PLAN_MAJOR };

  return {
    ...generated,
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    $id: PLAN_SCHEMA_URL,
    title: englishPrompts.workoutPlanHandoff.schema.title,
    properties,
    examples: [PLAN_EXAMPLE],
  };
}

type CatalogueRow = {
  __freeExerciseDbId: string;
  muscleGroup: string;
  equipmentType: string;
  isPopular?: boolean;
};

export function buildExerciseCatalogueText(): string {
  const names = new Map(
    (exercisesEnUS as { exerciseSlug: string; name: string }[]).map((copy) => [
      copy.exerciseSlug,
      copy.name,
    ])
  );
  const rows = (exercisesData as CatalogueRow[]).map((row) => {
    const name = names.get(row.__freeExerciseDbId);
    if (!name) {
      throw new Error(`Exercise copy is missing for slug "${row.__freeExerciseDbId}"`);
    }

    return JSON.stringify({
      slug: row.__freeExerciseDbId,
      name,
      muscle: row.muscleGroup,
      equipment: row.equipmentType,
      ...(row.isPopular ? { popular: true } : {}),
    });
  });
  const header = {
    schema: EXERCISE_CATALOGUE_ID,
    version: EXERCISE_CATALOGUE_VERSION,
    about: englishPrompts.workoutPlanHandoff.catalogueAbout,
    count: rows.length,
  };

  // One exercise per line, so a tool that reads only part of the file still gets whole entries.
  return `${JSON.stringify(header).slice(0, -1)},"exercises":[\n${rows.join(',\n')}\n]}\n`;
}

const prettyJson = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

export const buildPlanSchemaText = (): string => prettyJson(buildPlanJsonSchema());

export type PublicResource = { path: string; content: string };

export function buildPublicResources(): PublicResource[] {
  return [
    { path: EXERCISE_CATALOGUE_PATH, content: buildExerciseCatalogueText() },
    { path: PLAN_SCHEMA_PATH, content: buildPlanSchemaText() },
    { path: PLAN_EXAMPLE_PATH, content: prettyJson(PLAN_EXAMPLE) },
  ];
}

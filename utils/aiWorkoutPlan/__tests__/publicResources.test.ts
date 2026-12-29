import fs from 'node:fs';
import path from 'node:path';

import exercisesData from '@/data/exercisesData.json';

import {
  EXERCISE_CATALOGUE_PATH,
  PLAN_EXAMPLE_PATH,
  PLAN_SCHEMA_ID,
  PLAN_SCHEMA_PATH,
  PLAN_SCHEMA_URL,
  planDocumentSchema,
} from '../contract';
import { parseWorkoutPlanText } from '../parse';
import { buildPlanJsonSchema, buildPublicResources, PLAN_EXAMPLE } from '../publicResources';

const PUBLIC_DIRECTORY = path.resolve(__dirname, '../../../public');

const RESOURCES = buildPublicResources();

const contentOf = (resourcePath: string) =>
  RESOURCES.find((resource) => resource.path === resourcePath)?.content ?? '';

const catalogue = JSON.parse(contentOf(EXERCISE_CATALOGUE_PATH)) as {
  count: number;
  exercises: { slug: string; name: string; muscle: string; equipment: string }[];
};

describe('public AI resources', () => {
  it('publishes the exercise list, the schema and the example', () => {
    expect(RESOURCES.map((resource) => resource.path)).toEqual([
      EXERCISE_CATALOGUE_PATH,
      PLAN_SCHEMA_PATH,
      PLAN_EXAMPLE_PATH,
    ]);
  });

  it.each(RESOURCES.map((resource) => [resource.path, resource.content]))(
    'has %s committed as generated (run `npm run generate-ai-resources`)',
    (resourcePath, content) => {
      const committed = fs.readFileSync(path.join(PUBLIC_DIRECTORY, resourcePath), 'utf8');

      expect(committed).toBe(content);
    }
  );

  it('lists every bundled exercise with a name', () => {
    const bundled = (exercisesData as { __freeExerciseDbId: string }[]).map(
      (entry) => entry.__freeExerciseDbId
    );

    expect(catalogue.exercises.map((exercise) => exercise.slug).sort()).toEqual(
      [...bundled].sort()
    );
    expect(catalogue.count).toBe(bundled.length);
    expect(
      catalogue.exercises.filter(
        (exercise) => !exercise.name || !exercise.muscle || !exercise.equipment
      )
    ).toEqual([]);
  });

  it('serves the schema at the address it names itself', () => {
    const schema = buildPlanJsonSchema() as {
      $id: string;
      properties: Record<string, unknown>;
      required: string[];
    };

    expect(schema.$id).toBe(PLAN_SCHEMA_URL);
    expect(schema.properties.schema).toEqual({ const: PLAN_SCHEMA_ID });
    expect(schema.properties.source).toMatchObject({ const: 'musclog' });
    expect(schema.required).not.toContain('source');
    expect(schema.required).toEqual(
      expect.arrayContaining(['schema', 'version', 'title', 'workouts'])
    );
  });

  it('gives an example that is valid, imports whole and names real exercises', () => {
    const example = contentOf(PLAN_EXAMPLE_PATH);
    const parsed = parseWorkoutPlanText(example);
    const slugs = new Set(catalogue.exercises.map((exercise) => exercise.slug));

    expect(JSON.parse(example)).toEqual(PLAN_EXAMPLE);
    expect(planDocumentSchema.safeParse(JSON.parse(example)).success).toBe(true);
    expect(parsed).toMatchObject({ ok: true, skippedExercises: 0 });
    expect(
      PLAN_EXAMPLE.workouts
        .flatMap((workout) => workout.exercises)
        .filter((exercise) => !slugs.has(exercise.exerciseSlug))
    ).toEqual([]);
  });

  it('tells a schema validator that an exercise cannot carry both weight units', () => {
    expect(buildPlanJsonSchema()).toHaveProperty(
      'properties.workouts.items.properties.exercises.items.not',
      { required: ['weightKg', 'weightLb'] }
    );
  });

  it('lets an exercise carry a weight without asking for one', () => {
    const withWeight = (weight: Record<string, unknown>) =>
      planDocumentSchema.safeParse({
        ...PLAN_EXAMPLE,
        workouts: [
          {
            name: 'A',
            exercises: [{ exerciseSlug: 'Barbell_Squat', sets: 3, reps: 5, ...weight }],
          },
        ],
      }).success;

    expect([{}, { weightKg: 102.5 }, { weightLb: 225 }].map(withWeight)).toEqual([
      true,
      true,
      true,
    ]);
    expect([{ weightKg: 0 }, { weightKg: '100' }, { weightLb: 5000 }].map(withWeight)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('rejects a field the schema does not name', () => {
    expect(planDocumentSchema.safeParse({ ...PLAN_EXAMPLE, loads: 1 }).success).toBe(false);
  });
});

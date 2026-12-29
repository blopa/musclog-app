import exercisesData from '@/data/exercisesData.json';
import { buildExternalChatUrl } from '@/utils/aiOnboarding/instructions';
import {
  buildOpenHttpsUrl,
  OPEN_LINK_BASE_URL,
  OPEN_LINK_SUGGESTED_MAX_CHARS,
} from '@/utils/openLink';

import {
  EXERCISE_CATALOGUE_URL,
  MAX_PLAN_BYTES,
  PLAN_EXAMPLE_URL,
  PLAN_MAJOR,
  PLAN_SCHEMA_ID,
  PLAN_SCHEMA_URL,
} from '../contract';
import {
  buildWorkoutPlanInstructions,
  WORKOUT_INSTRUCTIONS_REVISION,
  WORKOUT_PLAN_FILE_NAME,
} from '../instructions';
import { parseWorkoutPlanText } from '../parse';
import { type CatalogueNames, resolvePlanExercises } from '../resolveExercises';
import { planToRawTemplate } from '../toTemplate';

const SLUGS = (exercisesData as { __freeExerciseDbId: string }[]).map(
  (entry) => entry.__freeExerciseDbId
);

const document = (overrides: Record<string, unknown> = {}) => ({
  schema: PLAN_SCHEMA_ID,
  version: PLAN_MAJOR,
  title: 'Upper / lower',
  workouts: [
    {
      name: 'Upper',
      exercises: [
        { exerciseSlug: 'Barbell_Bench_Press_-_Medium_Grip', sets: 3, reps: 8 },
        { exerciseSlug: 'Barbell_Squat', sets: 4, reps: 6 },
      ],
    },
  ],
  ...overrides,
});

const parse = (value: unknown) => parseWorkoutPlanText(JSON.stringify(value));

const CATALOGUE: CatalogueNames[] = [
  { exerciseSlug: 'Barbell_Squat', names: ['Barbell Squat', 'Agachamento com barra'] },
  { exerciseSlug: 'Barbell_Curl', names: ['Barbell Curl'] },
  { exerciseSlug: 'Dumbbell_Curl_A', names: ['Curl'] },
  { exerciseSlug: 'Dumbbell_Curl_B', names: ['Curl'] },
  { exerciseSlug: '3_4_Sit-Up', names: ['3/4 Sit-Up'] },
];

describe('parseWorkoutPlanText', () => {
  it('reads a plan and keeps the documented fields', () => {
    const result = parse(
      document({
        description: 'Four days',
        difficulty: 'intermediate',
        weekdays: ['Friday', 'monday', 'monday', 'someday'],
      })
    );

    expect(result).toMatchObject({
      ok: true,
      skippedExercises: 0,
      plan: {
        title: 'Upper / lower',
        description: 'Four days',
        difficulty: 'intermediate',
        weekDays: [0, 4],
      },
    });
  });

  it('preserves explicit Musclog attribution through a workout link', () => {
    const url = buildOpenHttpsUrl({
      kind: 'workout',
      payload: JSON.stringify(document({ source: 'musclog' })),
    });
    const parsed = parseWorkoutPlanText(url);

    expect(parsed).toMatchObject({ ok: true, plan: { source: 'musclog' } });
    if (parsed.ok) {
      expect(resolvePlanExercises(parsed.plan, CATALOGUE).plan.source).toBe('musclog');
    }
  });

  it.each([undefined, 'ai', 'other', 'MUSCLOG', ' musclog ', null, true])(
    'falls back to the untagged review for source %p',
    (source) => {
      const parsed = parse(document({ source }));
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.plan).not.toHaveProperty('source');
      }
    }
  );

  it('finds the JSON inside a code fence and a sentence', () => {
    const wrapped = `Here is your plan:\n\`\`\`json\n${JSON.stringify(document())}\n\`\`\`\nEnjoy!`;

    expect(parseWorkoutPlanText(wrapped).ok).toBe(true);
  });

  it('reads a rep range written as text and numbers written as strings', () => {
    const result = parse(
      document({
        workouts: [
          {
            name: 'A',
            exercises: [
              { exerciseSlug: 'Barbell_Squat', sets: '3', reps: '8-12' },
              { exerciseSlug: 'Barbell_Curl', sets: 3, reps: 10, minReps: 15 },
            ],
          },
        ],
      })
    );

    expect(result.ok && result.plan.workouts[0].exercises).toEqual([
      { exerciseSlug: 'Barbell_Squat', sets: 3, reps: 12, minReps: 8 },
      { exerciseSlug: 'Barbell_Curl', sets: 3, reps: 10 },
    ]);
  });

  const weightOf = (weight: Record<string, unknown>) => {
    const result = parse(
      document({
        workouts: [
          {
            name: 'A',
            exercises: [{ exerciseSlug: 'Barbell_Squat', sets: 3, reps: 8, ...weight }],
          },
        ],
      })
    );
    expect(result).toMatchObject({ ok: true, skippedExercises: 0 });

    return result.ok ? result.plan.workouts[0].exercises[0].weightKg : undefined;
  };

  it.each([
    ['kilograms', { weightKg: 102.5 }, 102.5],
    ['kilograms written as text', { weightKg: '62,5' }, 62.5],
    ['pounds', { weightLb: 225 }, 102.05828325],
    ['kilograms when both are given', { weightKg: 100, weightLb: 225 }, 100],
    ['pounds when the kilograms are unusable', { weightKg: 0, weightLb: 100 }, 45.359237],
  ])('reads a weight in %s', (_name, weight, expected) => {
    expect(weightOf(weight)).toBeCloseTo(expected, 8);
  });

  it.each([
    [{}],
    [{ weightKg: 0 }],
    [{ weightKg: -20 }],
    [{ weightKg: 5000 }],
    [{ weightLb: 5000 }],
    [{ weightKg: 'heavy' }],
    [{ weightKg: null }],
    [{ weight: 100 }],
  ])('keeps the exercise without a weight for %j', (weight) => {
    expect(weightOf(weight)).toBeUndefined();
  });

  it('counts exercises it cannot use instead of repairing them', () => {
    const result = parse(
      document({
        workouts: [
          {
            name: 'A',
            exercises: [
              { exerciseSlug: 'Barbell_Squat', sets: 3, reps: 8 },
              { exerciseSlug: 'Barbell_Curl', sets: 0, reps: 8 },
              { exerciseSlug: 'Barbell_Curl', sets: 3, reps: 'many' },
              { sets: 3, reps: 8 },
              'Barbell_Curl',
            ],
          },
        ],
      })
    );

    expect(result).toMatchObject({ ok: true, skippedExercises: 4 });
    expect(result.ok && result.plan.workouts[0].exercises).toHaveLength(1);
  });

  it('ignores stray keys and bounds long text', () => {
    const result = parse(
      document({ title: 'x'.repeat(300), loads: { squat: 100 }, difficulty: 'impossible' })
    );

    expect(result.ok && result.plan.title).toHaveLength(80);
    expect(result.ok && result.plan.difficulty).toBeUndefined();
  });

  it('drops a workout with no usable exercises and refuses a plan with none left', () => {
    const empty = {
      name: 'Empty',
      exercises: [{ exerciseSlug: 'Barbell_Squat', sets: 0, reps: 8 }],
    };
    const kept = document().workouts;

    expect(parse(document({ workouts: [empty, ...kept] }))).toMatchObject({
      ok: true,
      skippedExercises: 1,
    });
    expect(parse(document({ workouts: [empty] }))).toEqual({ ok: false, error: 'noExercises' });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['just words, no braces', 'notJson'],
    ['{ "schema": ', 'notJson'],
    ['[1, 2]', 'notJson'],
    [JSON.stringify({ schema: 'musclog-onboarding', version: 1 }), 'wrongSchema'],
    [JSON.stringify({ schema: PLAN_SCHEMA_ID, version: 'one' }), 'invalidVersion'],
    [JSON.stringify({ schema: PLAN_SCHEMA_ID, version: 0 }), 'invalidVersion'],
    [JSON.stringify({ schema: PLAN_SCHEMA_ID, version: PLAN_MAJOR + 1 }), 'newerVersion'],
    [JSON.stringify(document({ title: '  ' })), 'invalidPlan'],
    [JSON.stringify(document({ workouts: [] })), 'invalidPlan'],
    [JSON.stringify(document({ workouts: 'none' })), 'invalidPlan'],
  ])('refuses %j as %s', (text, error) => {
    expect(parseWorkoutPlanText(text)).toEqual({ ok: false, error });
  });

  it('refuses a file that is too large before parsing it', () => {
    expect(parseWorkoutPlanText(' '.repeat(MAX_PLAN_BYTES) + '{}')).toEqual({
      ok: false,
      error: 'tooLarge',
    });
  });

  it('caps the number of workouts and exercises', () => {
    const exercise = { exerciseSlug: 'Barbell_Squat', sets: 3, reps: 8 };
    const workout = { name: 'A', exercises: Array.from({ length: 30 }, () => exercise) };
    const result = parse(document({ workouts: Array.from({ length: 12 }, () => workout) }));

    expect(result.ok && result.plan.workouts).toHaveLength(7);
    expect(result.ok && result.plan.workouts[0].exercises).toHaveLength(20);
  });
});

describe('resolvePlanExercises', () => {
  const plan = (slugs: string[]) => {
    const parsed = parse(
      document({
        workouts: [
          {
            name: 'A',
            exercises: slugs.map((exerciseSlug) => ({ exerciseSlug, sets: 3, reps: 8 })),
          },
        ],
      })
    );
    if (!parsed.ok) {
      throw new Error('fixture must parse');
    }

    return parsed.plan;
  };

  it('matches an exact slug, a differently spelled slug and a name in another language', () => {
    const { workouts, unmatched } = resolvePlanExercises(
      plan(['Barbell_Squat', '3/4 sit-up', 'agachamento com barra', 'barbell curl']),
      CATALOGUE
    );

    expect(workouts[0].exercises.map((exercise) => exercise.exerciseId)).toEqual([
      'fx-Barbell_Squat',
      'fx-3_4_Sit-Up',
      'fx-Barbell_Curl',
    ]);
    expect(unmatched).toEqual([]);
  });

  it('reports an unknown name and an ambiguous one instead of guessing', () => {
    const { workouts, unmatched } = resolvePlanExercises(
      plan(['Barbell_Squat', 'Zottman curl', 'Curl']),
      CATALOGUE
    );

    expect(workouts[0].exercises).toHaveLength(1);
    expect(unmatched).toEqual([
      { requested: 'Zottman curl', workoutIndex: 0 },
      { requested: 'Curl', workoutIndex: 0 },
    ]);
  });

  it('drops a workout whose exercises were all unmatched', () => {
    const { workouts, unmatched } = resolvePlanExercises(plan(['nothing here']), CATALOGUE);

    expect(workouts).toEqual([]);
    expect(unmatched).toHaveLength(1);
  });

  it('matches the person’s own exercises by name and gives their id', () => {
    const { workouts, unmatched } = resolvePlanExercises(plan(['sled PUSH', 'Барьер']), CATALOGUE, [
      { id: 'own-1', name: 'Sled push' },
      { id: 'own-2', name: 'Барьер' },
    ]);

    expect(unmatched).toEqual([]);
    expect(workouts[0].exercises.map((exercise) => exercise.exerciseId)).toEqual([
      'own-1',
      'own-2',
    ]);
  });

  it('prefers a catalogue slug, then the name the person used, then a catalogue name', () => {
    const own = [{ id: 'own-1', name: 'Barbell Squat' }];
    const bySlug = resolvePlanExercises(plan(['Barbell_Squat']), CATALOGUE, own);
    const byOwnName = resolvePlanExercises(plan(['Barbell Squat']), CATALOGUE, own);
    const byOtherName = resolvePlanExercises(plan(['agachamento com barra']), CATALOGUE, own);

    expect(bySlug.workouts[0].exercises[0].exerciseId).toBe('fx-Barbell_Squat');
    expect(byOwnName.workouts[0].exercises[0].exerciseId).toBe('own-1');
    expect(byOtherName.workouts[0].exercises[0].exerciseId).toBe('fx-Barbell_Squat');
  });

  it('does not guess between two own exercises with one name', () => {
    const { unmatched } = resolvePlanExercises(plan(['Sled push']), CATALOGUE, [
      { id: 'own-1', name: 'Sled push' },
      { id: 'own-2', name: 'Sled push' },
    ]);

    expect(unmatched).toHaveLength(1);
  });

  it('resolves every slug the catalogue ships', () => {
    const catalogue = SLUGS.map((exerciseSlug) => ({ exerciseSlug, names: [] }));
    const sample = SLUGS.filter((_, index) => index % 7 === 0).slice(0, 20);
    const { workouts, unmatched } = resolvePlanExercises(plan(sample), catalogue);

    expect(unmatched).toEqual([]);
    expect(workouts[0].exercises.map((exercise) => exercise.exerciseId)).toEqual(
      sample.map((slug) => `fx-${slug}`)
    );
  });
});

describe('planToRawTemplate', () => {
  const resolved = (extra: Record<string, unknown> = {}) => {
    const parsed = parse(
      document({
        description: 'A plan',
        difficulty: 'beginner',
        workouts: [
          {
            name: 'Push',
            exercises: [
              {
                exerciseSlug: 'Barbell_Squat',
                sets: 3,
                reps: '8-12',
                restSeconds: 90,
                notes: 'Brace',
                supersetGroup: 'A',
              },
            ],
          },
          { exercises: [{ exerciseSlug: 'Barbell_Curl', sets: 2, reps: 15 }] },
        ],
        ...extra,
      })
    );
    if (!parsed.ok) {
      throw new Error('fixture must parse');
    }

    return resolvePlanExercises(parsed.plan, CATALOGUE);
  };

  it('numbers the days, names only the workouts that have a name and keeps the details', () => {
    const { plan, workouts } = resolved();
    const { template, options } = planToRawTemplate(plan, workouts);

    expect(template).toEqual({
      title: 'Upper / lower',
      description: 'A plan',
      difficulty: 'beginner',
      dayNames: { '1': 'Push' },
      exercises: [
        {
          exerciseId: 'fx-Barbell_Squat',
          day: 1,
          sets: 3,
          reps: 12,
          minReps: 8,
          restTimeAfter: 90,
          notes: 'Brace',
          supersetGroup: 'A',
        },
        { exerciseId: 'fx-Barbell_Curl', day: 2, sets: 2, reps: 15 },
      ],
    });
    expect(options).toEqual({ markSuggestedWeights: true });
  });

  it('marks suggested weights unless the file is a Musclog export without any weight', () => {
    const { plan, workouts } = resolved();
    const own = { ...plan, source: 'musclog' as const };

    expect(planToRawTemplate(own, workouts).options.markSuggestedWeights).toBe(false);
    expect(
      planToRawTemplate(
        {
          ...own,
          workouts: [
            { exercises: [{ ...own.workouts[0].exercises[0], weightKg: 20 }] },
            ...own.workouts.slice(1),
          ],
        },
        workouts
      ).options.markSuggestedWeights
    ).toBe(true);
  });

  it('hands over the weight in the file and nothing when there is none', () => {
    const { plan, workouts } = resolved({
      workouts: [
        {
          exercises: [
            { exerciseSlug: 'Barbell_Squat', sets: 3, reps: 5, weightLb: 100 },
            { exerciseSlug: 'Barbell_Curl', sets: 3, reps: 10 },
          ],
        },
      ],
    });
    const [squat, curl] = planToRawTemplate(plan, workouts).template.exercises ?? [];

    expect(squat.weightKg).toBeCloseTo(45.359237, 8);
    expect(curl).not.toHaveProperty('weightKg');
  });

  it('makes a weekly plan only when the file named weekdays', () => {
    const { plan, workouts } = resolved({ weekdays: ['wednesday', 'monday'] });

    expect(planToRawTemplate(plan, workouts).options).toEqual({
      cycleType: 'weekly',
      weekDays: [0, 2],
      markSuggestedWeights: true,
    });
  });

  it('rotates instead of dropping a workout when there are fewer weekdays than workouts', () => {
    const { plan, workouts } = resolved({ weekdays: ['monday'] });
    const { template, options } = planToRawTemplate(plan, workouts);

    expect(options).toEqual({ markSuggestedWeights: true });
    expect(new Set(template.exercises?.map((exercise) => exercise.day))).toEqual(new Set([1, 2]));
  });

  it('counts only the workouts that have a matched exercise against the weekdays', () => {
    const { plan, workouts } = resolved({ weekdays: ['monday'] });

    expect(planToRawTemplate(plan, workouts.slice(0, 1)).options).toEqual({
      cycleType: 'weekly',
      weekDays: [0],
      markSuggestedWeights: true,
    });
  });

  it('hands the id of an own exercise to the import', () => {
    const { plan } = resolved();
    const { template } = planToRawTemplate(plan, [
      { exercises: [{ exerciseId: 'own-1', sets: 2, reps: 15 }] },
    ]);

    expect(template.exercises).toEqual([{ exerciseId: 'own-1', day: 1, sets: 2, reps: 15 }]);
  });

  it('renumbers days after an unmatched workout was dropped', () => {
    const { plan } = resolved();
    const { template } = planToRawTemplate(plan, [
      { name: 'Only', exercises: [{ exerciseId: 'fx-Barbell_Curl', sets: 2, reps: 15 }] },
    ]);

    expect(template.dayNames).toEqual({ '1': 'Only' });
    expect(template.exercises).toEqual([
      { exerciseId: 'fx-Barbell_Curl', day: 1, sets: 2, reps: 15 },
    ]);
  });
});

describe('parseWorkoutPlanText with an open link', () => {
  const json = JSON.stringify(document());
  const link = buildOpenHttpsUrl({ kind: 'workout', payload: json });

  it.each([
    ['a bare link', link],
    ['a markdown link', `[Open in Musclog](${link})`],
    [
      'a whole message with the link and the block',
      `Done!\n[Open in Musclog](${link})\n\n\`\`\`json\n${json}\n\`\`\``,
    ],
  ])('reads %s', (_name, text) => {
    expect(parseWorkoutPlanText(text)).toMatchObject({
      ok: true,
      plan: { title: 'Upper / lower' },
    });
  });

  it('reads a link the prompt rule produced (Python quote with safe="")', () => {
    const python = json.replace(/[^A-Za-z0-9_.\-~]/g, (character) =>
      Array.from(
        Buffer.from(character, 'utf8'),
        (byte) => `%${byte.toString(16).toUpperCase().padStart(2, '0')}`
      ).join('')
    );
    expect(parseWorkoutPlanText(`[Open](${OPEN_LINK_BASE_URL}#workout=${python})`)).toMatchObject({
      ok: true,
    });
  });

  it('falls back to the JSON block when the link is damaged', () => {
    const damaged = `${OPEN_LINK_BASE_URL}#workout=%7B%22broken`;
    const text = `[Open in Musclog](${damaged})\n\n\`\`\`json\n${json}\n\`\`\``;

    expect(parseWorkoutPlanText(text)).toMatchObject({ ok: true });
  });

  it('reports the link problem when there is no usable block either', () => {
    expect(parseWorkoutPlanText(`${OPEN_LINK_BASE_URL}#workout=%7B%22broken`)).toEqual({
      ok: false,
      error: 'notJson',
    });
  });

  it('refuses a food link as the wrong document', () => {
    const food = buildOpenHttpsUrl({ kind: 'food', payload: json });
    expect(parseWorkoutPlanText(food)).toEqual({ ok: false, error: 'wrongSchema' });
  });

  it('applies the size cap to the decoded payload, not to the message around it', () => {
    const prose = 'chat '.repeat(2000);
    expect(parseWorkoutPlanText(`${prose}${link}`)).toMatchObject({ ok: true });

    const big = buildOpenHttpsUrl({ kind: 'workout', payload: ' '.repeat(MAX_PLAN_BYTES + 1) });
    expect(parseWorkoutPlanText(big)).toEqual({ ok: false, error: 'tooLarge' });
  });

  it('bounds the scan of a huge paste', () => {
    expect(parseWorkoutPlanText('x'.repeat(MAX_PLAN_BYTES * 4 + 1))).toEqual({
      ok: false,
      error: 'tooLarge',
    });
  });
});

describe('buildWorkoutPlanInstructions', () => {
  const text = buildWorkoutPlanInstructions({ language: 'pt-BR' });

  it('carries the revision, the language and the file name', () => {
    expect(WORKOUT_INSTRUCTIONS_REVISION).toBe(5);
    expect(text).toContain(`revision ${WORKOUT_INSTRUCTIONS_REVISION}`);
    expect(text).toContain('"pt-BR"');
    expect(text).toContain(WORKOUT_PLAN_FILE_NAME);
    expect(text).toContain('Leave out "source"');
  });

  it('links the exercise list, the schema and the example instead of carrying them', () => {
    expect(text).toContain(EXERCISE_CATALOGUE_URL);
    expect(text).toContain(PLAN_SCHEMA_URL);
    expect(text).toContain(PLAN_EXAMPLE_URL);
    expect(text).not.toContain('Barbell_Bench_Press_-_Medium_Grip');
    expect(text).not.toContain('"properties"');
    expect(text).toMatch(/cannot open them, ask me to attach/);
    expect(text).toMatch(/Never write slugs from memory/);
  });

  it.each(['en-US', 'pt-BR', 'ru-RU'])(
    'is short enough to open ChatGPT and Claude already filled in (%s)',
    (language) => {
      const prompt = buildWorkoutPlanInstructions({ language });

      expect(buildExternalChatUrl('chatgpt', prompt).prefilled).toBe(true);
      expect(buildExternalChatUrl('claude', prompt).prefilled).toBe(true);
    }
  );

  it('converts an existing routine without an interview and designs one with few questions', () => {
    expect(text).toMatch(/design a new plan, or convert one I already have/);
    expect(text).toMatch(/keep its workouts, exercises, order, sets, reps and weights/);
    expect(text).toMatch(/No interview/);
    expect(text).toMatch(/at most 3 questions at a time/);
    expect(text).toMatch(/confirm/i);
    expect(text).toMatch(/exerciseSlug missing from the list is my own exercise/);
  });

  it('asks for a weight only when the person gave the figure', () => {
    expect(text).toMatch(/"weightKg" or "weightLb" \(never both, never converted\)/);
    expect(text).toMatch(/only when I gave you the figure/);
    expect(text).toMatch(/Never estimate one/);
    expect(text).toMatch(/per dumbbell/);
  });

  it('shows a shape the app reads', () => {
    const shape = text.split('\n').find((line) => line.startsWith('- Shape: '));

    expect(parseWorkoutPlanText(shape?.slice('- Shape: '.length) ?? '')).toMatchObject({
      ok: true,
      skippedExercises: 0,
    });
  });

  it('asks for the open link, its encoding rule and the JSON fallback', () => {
    expect(text).toContain(`[Open in Musclog](${OPEN_LINK_BASE_URL}#workout=<encoded JSON>)`);
    expect(text).toContain('A-Z a-z 0-9 - _ . ~');
    expect(text).toContain("urllib.parse.quote(minified, safe='')");
    expect(text).toContain(String(OPEN_LINK_SUGGESTED_MAX_CHARS));
    expect(text).toMatch(/validate the JSON against the schema/);
    expect(text).toMatch(/could not validate/);
    expect(text).toMatch(/Paste JSON/);
    expect(text).toMatch(/phone that has Musclog/);
  });

  it('holds nothing about the person and is deterministic', () => {
    expect(text).not.toMatch(/api[_ -]?key/i);
    expect(buildWorkoutPlanInstructions({ language: 'pt-BR' })).toBe(text);
  });
});

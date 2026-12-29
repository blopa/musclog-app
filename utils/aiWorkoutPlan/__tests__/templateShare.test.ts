import { distributeWeekDays } from '@/utils/comeback/comebackSchedule';
import { OPEN_LINK_SUGGESTED_MAX_CHARS, parseOpenLink } from '@/utils/openLink';

import { planDocumentSchema } from '../contract';
import { parseWorkoutPlanText } from '../parse';
import { joinRepRangeNote } from '../repRangeNote';
import {
  buildPlanExport,
  type OwnExercisePolicy,
  type PlanExport,
  planShareUrl,
  type ShareableTemplate,
} from '../templateShare';

const set = (targetReps: number, extra: Record<string, unknown> = {}) => ({
  targetReps,
  ...extra,
});

const exportOne = (template: ShareableTemplate, policy: OwnExercisePolicy = 'leaveOut') =>
  buildPlanExport(
    { name: template.name, description: template.description, workouts: [template] },
    policy
  );

describe('exporting one workout', () => {
  it('builds a document the plan contract accepts, from catalogue exercises only', () => {
    const built = exportOne({
      name: ' Push day ',
      description: 'Chest and triceps',
      exercises: [
        {
          exerciseId: 'fx-Barbell_Bench_Press_-_Medium_Grip',
          notes: ' pause on the chest ',
          sets: [set(8, { restTimeAfter: 90 }), set(10), set(12)],
        },
        { exerciseId: 'custom-123', sets: [set(10)] },
        { exerciseId: 'fx-Triceps_Pushdown', sets: [set(12, { setType: 'warmup' })] },
      ],
    });

    expect(built?.skippedExercises).toBe(2);
    expect(planDocumentSchema.safeParse(built?.document).success).toBe(true);
    expect(built?.document).toMatchObject({
      title: 'Push day',
      description: 'Chest and triceps',
      workouts: [
        {
          name: 'Push day',
          exercises: [
            {
              exerciseSlug: 'Barbell_Bench_Press_-_Medium_Grip',
              sets: 3,
              reps: 12,
              minReps: 8,
              restSeconds: 90,
              notes: 'pause on the chest',
            },
          ],
        },
      ],
    });
  });

  it('gives each shared group a label and keeps warm-ups out of the set count', () => {
    const built = exportOne({
      name: 'Arms',
      exercises: [
        {
          exerciseId: 'fx-Dumbbell_Bicep_Curl',
          groupId: 'a',
          sets: [set(10, { setType: 'warmup' }), set(10), set(10)],
        },
        { exerciseId: 'fx-Triceps_Pushdown', groupId: 'a', sets: [set(12), set(12)] },
        { exerciseId: 'fx-Hammer_Curls', groupId: 'b', sets: [set(12)] },
      ],
    });
    const exercises = exportedExercises(built) ?? [];

    expect(exercises.map((exercise) => exercise.sets)).toEqual([2, 2, 1]);
    expect(exercises.map((exercise) => exercise.supersetGroup)).toEqual(['1', '1', '2']);
  });

  it('returns null when nothing can travel', () => {
    expect(
      exportOne({ name: 'Mine', exercises: [{ exerciseId: 'x', sets: [set(5)] }] })
    ).toBeNull();
    expect(exportOne({ name: 'Empty', exercises: [] })).toBeNull();
  });

  it('keeps every number inside the contract bounds', () => {
    const built = exportOne({
      name: 'x'.repeat(200),
      exercises: [
        {
          exerciseId: 'fx-Leg_Press',
          sets: [set(500, { restTimeAfter: 99999 }), ...Array.from({ length: 14 }, () => set(0))],
        },
      ],
    });

    expect(planDocumentSchema.safeParse(built?.document).success).toBe(true);
  });
});

describe('planShareUrl', () => {
  const plan = {
    name: 'Legs (heavy) & more',
    workouts: [
      {
        name: 'Legs (heavy) & more',
        exercises: [{ exerciseId: 'fx-Barbell_Squat', sets: [set(8), set(8), set(8)] }],
      },
    ],
  };

  it('is an open link the app and the review parse back into the same plan', () => {
    const url = planShareUrl(plan) ?? '';

    expect(url.startsWith('https://musclog.app/open#workout=')).toBe(true);
    expect(url).not.toMatch(/[()'!*]/);

    const link = parseOpenLink(url);
    expect(link).toMatchObject({ matches: true, link: { kind: 'workout' } });

    const parsed = parseWorkoutPlanText(url);
    expect(parsed.ok).toBe(true);
    expect(parsed.ok && parsed.plan.title).toBe('Legs (heavy) & more');
    expect(parsed.ok && parsed.plan.source).toBe('musclog');
    expect(parsed.ok && parsed.plan.workouts[0].exercises[0]).toMatchObject({
      exerciseSlug: 'Barbell_Squat',
      sets: 3,
      reps: 8,
    });
  });

  it('is null when the link would be too long to share', () => {
    const big = {
      name: 'Big',
      exercises: Array.from({ length: 20 }, (_, index) => ({
        exerciseId: `fx-Exercise_${index}`,
        notes: 'é'.repeat(200),
        sets: [set(8)],
      })),
    };

    expect(planShareUrl({ name: 'Big', workouts: [big] })).toBeNull();
    expect(OPEN_LINK_SUGGESTED_MAX_CHARS).toBeGreaterThan(0);
  });
});

const exportedExercises = (built: PlanExport | null) => built?.document.workouts[0].exercises;

describe('what a JSON export keeps and says it loses', () => {
  it('writes the person’s own exercises by name, and only for the JSON', () => {
    const template = {
      name: 'Mine',
      exercises: [
        { exerciseId: 'abc123', name: 'Sled push', sets: [set(10)] },
        { exerciseId: 'fx-Leg_Press', name: 'Leg press', sets: [set(10)] },
      ],
    };

    expect(exportOne(template, 'byName')).toMatchObject({
      ownExercises: 1,
      skippedExercises: 0,
      document: {
        workouts: [{ exercises: [{ exerciseSlug: 'Sled push' }, { exerciseSlug: 'Leg_Press' }] }],
      },
    });
    expect(exportOne(template)).toMatchObject({
      ownExercises: 0,
      skippedExercises: 1,
    });
  });

  it('reports nothing lost for a workout the format holds whole', () => {
    expect(
      exportOne({
        name: 'Plain',
        exercises: [
          {
            exerciseId: 'fx-Leg_Press',
            notes: 'slow',
            sets: [set(10, { restTimeAfter: 60 }), set(10, { restTimeAfter: 60 })],
          },
        ],
      })
    ).toMatchObject({ losses: [], skippedExercises: 0 });
  });

  it('names weights, warm-ups, set details and progression rules', () => {
    const built = exportOne({
      name: 'Heavy',
      exercises: [
        {
          exerciseId: 'fx-Barbell_Squat',
          hasProgressionRule: true,
          sets: [
            set(5, { setType: 'warmup', targetWeight: 40 }),
            set(8, { targetWeight: 100 }),
            set(6, { targetWeight: 110, setType: 'drop_set' }),
          ],
        },
      ],
    });

    expect(built?.losses).toEqual(['weights', 'warmups', 'setDetails', 'progression']);
    expect(JSON.stringify(built?.document)).not.toMatch(/weight/i);
  });

  it('turns the note an import wrote for a rep range back into a range', () => {
    const block = (notes: string, reps: number) =>
      exportOne({
        name: 'A',
        exercises: [{ exerciseId: 'fx-Leg_Press', notes, sets: [set(reps), set(reps)] }],
      });

    expect(exportedExercises(block(joinRepRangeNote(12, 8, 'brace')!, 12))?.[0]).toMatchObject({
      reps: 12,
      minReps: 8,
      notes: 'brace',
    });
    expect(exportedExercises(block(joinRepRangeNote(12, 8, undefined)!, 12))?.[0]).toEqual({
      exerciseSlug: 'Leg_Press',
      sets: 2,
      reps: 12,
      minReps: 8,
    });
    expect(exportedExercises(block('Target 8–12 reps', 10))?.[0]).toEqual({
      exerciseSlug: 'Leg_Press',
      sets: 2,
      reps: 10,
      notes: 'Target 8–12 reps',
    });
  });

  it('leaves out a repeated exercise, which an import would drop', () => {
    const squat = { exerciseId: 'fx-Barbell_Squat', sets: [set(5)] };

    expect(exportOne({ name: 'A', exercises: [squat, squat] })).toMatchObject({
      skippedExercises: 1,
    });
  });
});

describe('buildPlanExport', () => {
  const day = (name: string, weekDays?: number[], description?: string) => ({
    name,
    weekDays,
    description,
    exercises: [{ exerciseId: 'fx-Barbell_Squat', sets: [set(5)] }],
  });

  it('carries a weekly schedule that an import rebuilds exactly', () => {
    const built = buildPlanExport(
      { name: 'Split', workouts: [day('Lower', [1, 4]), day('Upper', [0, 3])] },
      'byName'
    );

    expect(built?.document.weekdays).toEqual(['monday', 'tuesday', 'thursday', 'friday']);
    expect(built?.document.workouts.map((workout) => workout.name)).toEqual(['Upper', 'Lower']);
    expect(built?.losses).toEqual([]);

    const parsed = parseWorkoutPlanText(JSON.stringify(built?.document));
    expect(parsed.ok && distributeWeekDays(2, parsed.plan.weekDays)).toEqual([
      [0, 3],
      [1, 4],
    ]);
  });

  it.each([
    ['two days in a row for one workout', [day('A', [0, 1]), day('B', [3])]],
    ['a workout with no day', [day('A', [0]), day('B', [])]],
    ['two workouts on the same day', [day('A', [0]), day('B', [0])]],
  ])('drops the weekdays and says so for %s', (_name, workouts) => {
    const built = buildPlanExport({ name: 'Odd', workouts }, 'byName');

    expect(built?.document.weekdays).toBeUndefined();
    expect(built?.document.workouts).toHaveLength(2);
    expect(built?.losses).toEqual(['weekDays']);
  });

  it('leaves a rotating plan without weekdays and without a warning', () => {
    const built = buildPlanExport(
      { name: 'Rotation', difficulty: 'beginner', workouts: [day('A'), day('B')] },
      'byName'
    );

    expect(built?.document).toMatchObject({ difficulty: 'beginner' });
    expect(built?.document.weekdays).toBeUndefined();
    expect(built?.losses).toEqual([]);
  });

  it('says when a workout description or an eighth workout cannot travel', () => {
    const built = buildPlanExport(
      {
        name: 'Long',
        workouts: [
          day('A', undefined, 'only mine'),
          ...Array.from({ length: 7 }, (_, index) => day(`D${index}`)),
        ],
      },
      'byName'
    );

    expect(built?.document.workouts).toHaveLength(7);
    expect(built?.losses).toEqual(['workoutDescriptions', 'extraWorkouts']);
    expect(planDocumentSchema.safeParse(built?.document).success).toBe(true);
  });

  it('is null for a plan with nothing to export', () => {
    expect(buildPlanExport({ name: 'Empty', workouts: [] }, 'byName')).toBeNull();
  });
});

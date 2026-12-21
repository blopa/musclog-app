import { packOpticalContainer, unpackOpticalContainer } from '@/utils/optical/container';
import { parseShareEnvelope } from '@/utils/share/shareEnvelope';
import { shareSenderPayload } from '@/utils/share/shareSenderPayload';

import {
  getWorkoutBuilderCatalogue,
  getWorkoutBuilderExercise,
  getWorkoutBuilderMuscle,
} from '../catalogue';
import {
  createWorkoutBuilderDraft,
  effectiveDraftName,
  parseDraftForExport,
  readWorkoutBuilderDraft,
  validateWorkoutBuilderDraft,
  WORKOUT_BUILDER_LIMITS,
  type WorkoutBuilderDraft,
  type WorkoutBuilderExercise,
} from '../contract';
import { buildWorkoutBuilderEnvelope } from '../envelope';

const builtin: WorkoutBuilderExercise = {
  id: '00',
  name: 'Barbell Bench Press',
  slug: 'Barbell_Bench_Press_-_Medium_Grip',
  notes: 'Slow eccentric',
  group: 'A',
  sets: [
    { reps: 6, weightKg: 45.359237, restSeconds: 90 },
    { reps: 4, weightKg: 56.69904625 },
  ],
};

const custom: WorkoutBuilderExercise = {
  id: '01',
  name: 'Gym-specific row',
  notes: 'Pin 3',
  muscle: 'back',
  equipment: 'cable',
  group: 'A',
  sets: [{ reps: 8, restSeconds: 0 }],
};

const week: WorkoutBuilderDraft = {
  name: 'My week',
  mode: 'weekly',
  workouts: [
    { id: 'w1', name: 'Upper', days: [5, 1, 1], exercises: [builtin, custom] },
    { id: 'w2', name: 'Push', days: [3], exercises: [builtin] },
  ],
};

describe('browser workout builder transfer', () => {
  it('keeps canonical shipped IDs and definitions, custom fields, repeats, and set order', () => {
    const envelope = buildWorkoutBuilderEnvelope(week, 123);
    const records = envelope.records;
    expect(envelope.summary).toEqual({
      name: 'My week',
      workouts: [
        { name: 'Upper', exerciseCount: 2 },
        { name: 'Push', exerciseCount: 1 },
      ],
    });
    expect(records.exercises).toHaveLength(2);
    expect(records.exercises[0]).toMatchObject({
      id: 'fx-Barbell_Bench_Press_-_Medium_Grip',
      source: 'app',
      description: expect.any(String),
      equipment_type: 'barbell',
    });
    expect(records.exercises[1]).toMatchObject({
      name: custom.name,
      source: 'user',
      muscle_group: 'back',
      equipment_type: 'cable',
    });
    expect(records.muscles).toContainEqual(
      expect.objectContaining({ name: 'pectoralis_major', muscle_group: 'chest' })
    );
    expect(records.exercise_muscles).toContainEqual(
      expect.objectContaining({
        exercise_id: records.exercises[0].id,
        role: 'primary',
      })
    );
    expect(records.workout_plan_templates.map(({ week_days_json }) => week_days_json)).toEqual([
      '[1,5]',
      '[3]',
    ]);
    const blocks = records.workout_template_exercises;
    expect(blocks[0]).toMatchObject({ exercise_order: 0, notes: 'Slow eccentric' });
    expect(blocks[0].group_id).toBe(blocks[1].group_id);
    expect(blocks[0].group_id).not.toBe(blocks[2].group_id);
    expect(blocks[0].exercise_id).toBe(blocks[2].exercise_id);
    expect(records.workout_template_sets[0]).toMatchObject({
      target_reps: 6,
      target_weight: 45.359237,
      rest_time_after: 90,
      set_order: 0,
    });
    expect(records.workout_template_sets[1]).toMatchObject({
      target_reps: 4,
      target_weight: 56.69904625,
      set_order: 1,
    });
    expect(records.workout_template_sets[1].rest_time_after).toBeUndefined();
    expect(records.workout_template_sets[2]).toMatchObject({
      target_reps: 8,
      target_weight: 0,
      rest_time_after: 0,
    });
  });

  it('exports rotating memberships without stale weekdays and supports standalone workouts', () => {
    const rotation = buildWorkoutBuilderEnvelope({ ...week, mode: 'rotation' });
    expect(rotation.records.workout_plans[0].cycle_type).toBe('rotating');
    expect(rotation.records.workout_plan_templates[0].week_days_json).toBeUndefined();
    const standalone = buildWorkoutBuilderEnvelope({
      ...week,
      name: '',
      mode: 'workout',
      workouts: [week.workouts[0]],
    });
    expect(standalone.kind).toBe('workout');
    expect(standalone.summary.name).toBe('Upper');
    expect(standalone.records.workout_plans).toBeUndefined();
  });

  it('round-trips through the existing optical container and envelope reader', async () => {
    const payload = shareSenderPayload({
      envelope: buildWorkoutBuilderEnvelope(week),
      photo: 'none',
    });
    const { container } = await packOpticalContainer(payload.json, payload);
    const received = await unpackOpticalContainer(container);
    expect(received.meta.payloadKind).toBe(payload.payloadKind);
    expect(parseShareEnvelope(received.json)).toMatchObject({
      kind: 'workoutPlan',
      summary: { name: week.name },
    });
  });

  it('accepts stored drafts without enabling incomplete or invalid sends', () => {
    const blank = createWorkoutBuilderDraft();
    expect(readWorkoutBuilderDraft({ ...blank, ignored: true })).toEqual(blank);
    expect(
      readWorkoutBuilderDraft({ ...blank, workouts: [{ ...blank.workouts[0], days: [99] }] })
    ).toBeNull();
    expect(validateWorkoutBuilderDraft(blank)).toEqual({ code: 'workoutName' });
    expect(() => buildWorkoutBuilderEnvelope(blank)).toThrow('workoutName');
    expect(
      validateWorkoutBuilderDraft({
        ...week,
        workouts: [{ ...week.workouts[0], days: [] }],
      })
    ).toEqual({ code: 'chooseDay', name: 'Upper' });
    expect(() =>
      buildWorkoutBuilderEnvelope({
        ...week,
        workouts: [
          { ...week.workouts[0], exercises: [{ ...builtin, slug: 'not-a-real-exercise' }] },
        ],
      })
    ).toThrow('unknownExercise');
  });

  it('refuses a custom exercise outside the app’s equipment and muscle groups', () => {
    const withCustom = (patch: Record<string, unknown>) => ({
      ...week,
      workouts: [{ ...week.workouts[0], exercises: [{ ...custom, ...patch }] }],
    });

    expect(readWorkoutBuilderDraft(withCustom({ equipment: 'sandbag' }))).toBeNull();
    expect(readWorkoutBuilderDraft(withCustom({ muscle: 'quadriceps' }))).toBeNull();
  });

  it('has matching muscle definitions for the shipping picker catalogue', () => {
    const catalogue = getWorkoutBuilderCatalogue();
    expect(catalogue.length).toBeGreaterThan(800);
    for (const { slug } of catalogue) {
      const exercise = getWorkoutBuilderExercise(slug);
      expect(exercise).toBeDefined();
      for (const muscle of exercise?.targetMuscles ?? []) {
        expect(getWorkoutBuilderMuscle(muscle).group).not.toBe('');
      }
    }
  });

  it('derives effectiveDraftName, enforces groupLength, and parses once for export', () => {
    const standaloneNamedInWorkout: WorkoutBuilderDraft = {
      name: '  ',
      mode: 'workout',
      workouts: [{ ...week.workouts[0], name: '  Upper A  ' }],
    };
    expect(effectiveDraftName(standaloneNamedInWorkout)).toBe('Upper A');
    expect(effectiveDraftName(week)).toBe('My week');
    expect(effectiveDraftName(createWorkoutBuilderDraft())).toBe('');

    const longGroupDraft = {
      ...week,
      workouts: [
        {
          ...week.workouts[0],
          exercises: [{ ...builtin, group: 'x'.repeat(WORKOUT_BUILDER_LIMITS.groupLength + 1) }],
        },
      ],
    };
    expect(readWorkoutBuilderDraft(longGroupDraft)).toBeNull();
    expect(parseDraftForExport(week)).toEqual({
      draft: expect.objectContaining({
        name: 'My week',
        workouts: expect.arrayContaining([expect.objectContaining({ id: 'w1', days: [5, 1] })]),
      }),
    });
    expect(parseDraftForExport(createWorkoutBuilderDraft())).toEqual({
      issue: { code: 'workoutName' },
    });
  });
});

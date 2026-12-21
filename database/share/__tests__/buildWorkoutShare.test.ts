import { fetchByIds } from '@/database/queryByIds';
import { createThumbnail } from '@/utils/file';
import {
  buildWorkoutShareEnvelope,
  buildWorkoutSharePayload,
  workoutTargetHasImage,
} from '@/database/share/buildWorkoutShare';

jest.mock('@/database/database-instance', () => ({
  database: { read: (fn: () => unknown) => fn() },
}));
jest.mock('@/database/queryByIds', () => ({ fetchByIds: jest.fn() }));
jest.mock('@/utils/file', () => ({
  createThumbnail: jest.fn().mockResolvedValue({ base64: 'YWJj', width: 10, height: 10 }),
}));

const model = (id: string, raw: Record<string, unknown>, fields: Record<string, unknown> = {}) => ({
  id,
  _raw: { id, created_at: 1, updated_at: 1, ...raw },
  ...fields,
});

beforeEach(() => {
  const rows: Record<string, ReturnType<typeof model>[]> = {
    workout_plans: [model('p', { name: 'Plan', cycle_type: 'weekly' }, { name: 'Plan' })],
    workout_plan_templates: [
      model('m', { plan_id: 'p', template_id: 'w', position: 0 }, { templateId: 'w', position: 0 }),
    ],
    workout_templates: [model('w', { name: 'Workout', is_archived: false }, { name: 'Workout' })],
    workout_template_exercises: [
      model(
        'te',
        {
          template_id: 'w',
          exercise_id: 'e',
          exercise_order: 0,
          group_id: 'g',
          progression_json: '{}',
        },
        { templateId: 'w', exerciseId: 'e', exerciseOrder: 0 }
      ),
    ],
    workout_template_sets: [
      model(
        's',
        {
          template_exercise_id: 'te',
          target_reps: 8,
          target_weight: 10,
          set_order: 0,
          set_type: 'normal',
        },
        { setOrder: 0 }
      ),
    ],
    schedules: [model('sc', { template_id: 'w', day_of_week: 'Monday' })],
    exercises: [
      model(
        'e',
        {
          name: 'Exercise',
          description: '',
          muscle_group: 'chest',
          equipment_type: 'barbell',
          mechanic_type: 'compound',
          image_url: 'file:///image.jpg',
          load_multiplier: 1,
          source: 'user',
          catalogue_origin_id: 'fx-Exercise',
        },
        { imageUrl: 'file:///image.jpg' }
      ),
    ],
    exercise_muscles: [
      model('em', { exercise_id: 'e', muscle_id: 'mu', role: 'primary' }, { muscleId: 'mu' }),
    ],
    exercise_aliases: [model('a', { exercise_id: 'e', alias: 'Alias' })],
    muscles: [model('mu', { name: 'chest', muscle_group: 'chest', display_name: 'Chest' })],
  };
  jest.mocked(fetchByIds).mockImplementation(async (table) => (rows[table] ?? []) as never);
});

test('exports the plan, ordered dependencies and portable image without unrelated tables', async () => {
  const { envelope } = await buildWorkoutShareEnvelope({ kind: 'plan', id: 'p' });
  expect(envelope.summary).toEqual({
    name: 'Plan',
    workouts: [{ name: 'Workout', exerciseCount: 1 }],
  });
  expect(envelope.records.workout_template_exercises[0]).toMatchObject({
    group_id: 'g',
    progression_json: '{}',
  });
  expect(envelope.records.schedules).toHaveLength(1);
  expect(envelope.records.exercises[0]).toMatchObject({
    image_url: 'share-asset:exerciseImage0',
    catalogue_origin_id: 'fx-Exercise',
  });
  expect(envelope.assets?.exerciseImage0).toBeDefined();
  expect(envelope.records.workout_logs).toBeUndefined();
  const payload = await buildWorkoutSharePayload({ kind: 'workout', id: 'w' });
  expect(JSON.parse(payload.json).kind).toBe('workout');
});

test('rejects a missing required exercise', async () => {
  const original = jest.mocked(fetchByIds).getMockImplementation()!;
  jest
    .mocked(fetchByIds)
    .mockImplementation((table, ...args) =>
      table === 'exercises' ? Promise.resolve([]) : original(table, ...args)
    );
  await expect(buildWorkoutShareEnvelope({ kind: 'workout', id: 'w' })).rejects.toThrow(
    'Exercise not found: e'
  );
});

test('keeps the complete routine without decoding thumbnails when photos are off', async () => {
  jest.mocked(createThumbnail).mockClear();
  const { envelope, photo } = await buildWorkoutShareEnvelope(
    { kind: 'plan', id: 'p' },
    { includeImage: false }
  );
  expect(createThumbnail).not.toHaveBeenCalled();
  expect(envelope.assets).toBeUndefined();
  expect(envelope.records.exercises[0].image_url).toBeUndefined();
  expect(envelope.records.workout_template_sets).toHaveLength(1);
  expect(photo).toBe('none');
});

test('does not include remote image URLs when includeImage is false', async () => {
  const original = jest.mocked(fetchByIds).getMockImplementation()!;
  jest.mocked(fetchByIds).mockImplementation(async (table, ...args) => {
    const rows = await original(table, ...args);
    if (table === 'exercises') {
      return [
        model(
          'e',
          { name: 'Exercise', image_url: 'https://cdn.example.com/bench.jpg' },
          { imageUrl: 'https://cdn.example.com/bench.jpg' }
        ),
      ] as never;
    }
    return rows;
  });

  const { envelope, photo } = await buildWorkoutShareEnvelope(
    { kind: 'plan', id: 'p' },
    { includeImage: false }
  );

  expect(envelope.records.exercises[0].image_url).toBeUndefined();
  expect(photo).toBe('none');
});

test('workoutTargetHasImage reflects whether any exercise in the target has an image', async () => {
  expect(await workoutTargetHasImage({ kind: 'plan', id: 'p' })).toBe(true);

  const original = jest.mocked(fetchByIds).getMockImplementation()!;
  jest.mocked(fetchByIds).mockImplementation(async (table, ...args) => {
    const rows = await original(table, ...args);
    if (table === 'exercises') {
      return [model('e', { name: 'Exercise' })] as never;
    }
    return rows;
  });

  expect(await workoutTargetHasImage({ kind: 'workout', id: 'w' })).toBe(false);
});

test('drops oversized photos rather than failing to send the routine', async () => {
  jest.mocked(createThumbnail).mockResolvedValueOnce({
    base64: 'AAAA'.repeat(1_400_000),
    uri: 'file:///image.jpg',
    width: 10,
    height: 10,
  });
  const { envelope, photo } = await buildWorkoutShareEnvelope({ kind: 'plan', id: 'p' });
  expect(envelope.assets).toBeUndefined();
  expect(envelope.records.exercises[0].image_url).toBeUndefined();
  expect(envelope.records.workout_template_sets).toHaveLength(1);
  expect(photo).toBe('unavailable');
});

test('keeps earlier photos when two individually valid images exceed the total budget', async () => {
  const original = jest.mocked(fetchByIds).getMockImplementation()!;
  jest.mocked(fetchByIds).mockImplementation(async (table, ...args) => {
    const rows = await original(table, ...args);
    if (table === 'exercises') {
      return [
        ...rows,
        model('second', { name: 'Second exercise', image_url: 'file:///second.jpg' }),
      ] as never;
    }
    if (table === 'workout_template_exercises') {
      return [
        ...rows,
        model(
          'second-block',
          { template_id: 'w', exercise_id: 'second', exercise_order: 1 },
          { templateId: 'w', exerciseId: 'second', exerciseOrder: 1 }
        ),
      ] as never;
    }
    return rows;
  });
  const image = { base64: 'AAAA'.repeat(800_000), uri: 'file:///image.jpg', width: 10, height: 10 };
  jest.mocked(createThumbnail).mockResolvedValueOnce(image).mockResolvedValueOnce(image);

  const { envelope } = await buildWorkoutShareEnvelope({ kind: 'plan', id: 'p' });
  expect(Object.keys(envelope.assets ?? {})).toEqual(['exerciseImage0']);
  expect(envelope.records.exercises[0].image_url).toBe('share-asset:exerciseImage0');
  expect(envelope.records.exercises[1].image_url).toBeUndefined();
  expect(envelope.records.workout_template_exercises).toHaveLength(2);
});

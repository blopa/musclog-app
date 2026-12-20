import { fetchByIds } from '@/database/queryByIds';
import {
  buildWorkoutShareEnvelope,
  buildWorkoutSharePayload,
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
      model('e', {
        name: 'Exercise',
        description: '',
        muscle_group: 'chest',
        equipment_type: 'barbell',
        mechanic_type: 'compound',
        image_url: 'file:///image.jpg',
        load_multiplier: 1,
      }),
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
  expect(envelope.records.exercises[0].image_url).toBe('share-asset:exerciseImage0');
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

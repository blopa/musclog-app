import { parseWorkoutShareFile } from '@/utils/share/parseWorkoutShareFile';
import { MusclogShareError } from '@/utils/share/shareEnvelope';

const workout = {
  _musclogShare: 1,
  kind: 'workout',
  kindVersion: 1,
  createdAtMs: 1,
  rootTable: 'workout_templates',
  rootId: 'w',
  records: {
    workout_templates: [{ id: 'w', name: 'Day A' }],
    workout_template_exercises: [{ id: 'row', template_id: 'w', exercise_id: 'e' }],
    workout_template_sets: [
      { id: 's', template_exercise_id: 'row', target_weight: 42, target_reps: 8 },
    ],
    exercises: [{ id: 'e', name: 'Custom lift' }],
  },
  summary: { name: 'Day A', workouts: [{ name: 'Day A', exerciseCount: 1 }] },
};

describe('parseWorkoutShareFile', () => {
  it('leaves legacy JSON and fenced assistant output to the legacy parser', () => {
    expect(parseWorkoutShareFile('{"schema":"musclog-workout-plan"}')).toBeNull();
    expect(parseWorkoutShareFile('```json\n{}\n```')).toBeNull();
  });

  it('keeps target weights and custom exercises in a browser download', () => {
    expect(parseWorkoutShareFile(JSON.stringify(workout))).toEqual(workout);
  });

  it('rejects a share with an invalid relation', () => {
    const broken = { ...workout, records: { ...workout.records, exercises: [] } };
    expect(() => parseWorkoutShareFile(JSON.stringify(broken))).toThrow('exercise_id');
  });

  it('does not fall back to legacy parsing for a newer share version', () => {
    try {
      parseWorkoutShareFile(JSON.stringify({ ...workout, kindVersion: 999 }));
      throw new Error('Expected parseWorkoutShareFile to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MusclogShareError);
      expect((error as MusclogShareError).code).toBe('unsupported-kind-version');
    }
  });

  it('rejects non-workout share envelopes with unsupported-kind', () => {
    const food = {
      _musclogShare: 1,
      createdAtMs: 1,
      kind: 'food',
      kindVersion: 1,
      records: { foods: [{ id: 'f', name: 'Rice' }] },
      rootId: 'f',
      rootTable: 'foods',
      summary: {
        hasImage: false,
        name: 'Rice',
        nutrients: { calories: 130, carbs: 28, fat: 0.3, fiber: 0.4, protein: 2.7 },
        nutritionBasis: 'per_100g',
        portions: [],
      },
    };
    try {
      parseWorkoutShareFile(JSON.stringify(food));
      throw new Error('Expected parseWorkoutShareFile to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(MusclogShareError);
      expect((error as MusclogShareError).code).toBe('unsupported-kind');
    }
  });
});

it('receives the same workout from the public QR transport or the download', async () => {
  const {
    packOpticalContainer,
    unpackOpticalContainer,
    OPTICAL_EXPORT_VERSION_SHARE,
    OPTICAL_PAYLOAD_KIND_SHARE,
  } = await import('@/utils/optical/container');
  const { getOpticalPreset } = await import('@/utils/optical/presets');
  const { OpticalReceiver } = await import('@/utils/optical/receiverSession');
  const { OpticalStream } = await import('@/utils/optical/senderSession');

  const json = JSON.stringify(workout);
  const { container } = await packOpticalContainer(json, {
    exportVersion: OPTICAL_EXPORT_VERSION_SHARE,
    payloadKind: OPTICAL_PAYLOAD_KIND_SHARE,
  });
  const receiver = new OpticalReceiver();
  const stream = new OpticalStream(container, getOpticalPreset('tiny'), 42);
  for (let frame = 0; frame < stream.k; frame++) {
    receiver.accept(stream.next(), frame * 100);
  }

  const bytes = receiver.takeContainer();
  expect(bytes).toEqual(container);
  expect(parseWorkoutShareFile((await unpackOpticalContainer(bytes!)).json)).toEqual(
    parseWorkoutShareFile(json)
  );
});

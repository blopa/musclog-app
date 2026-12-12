import encoderRecord from '@/data/voiceRouterModel.json';
import shippedHead from '@/data/workoutVoiceHead.json';
import { trainingRules } from '@/utils/rules/training';
import {
  classifyWorkoutVoice,
  decideWorkoutVoice,
  parseWorkoutVoiceHead,
  type WorkoutVoiceHead,
} from '@/utils/workoutVoice/head';
import { WORKOUT_VOICE_CLASSES, type WorkoutVoiceClass } from '@/utils/workoutVoice/types';

const SHA = 'a'.repeat(64);
const CLASSES: WorkoutVoiceClass[] = [...WORKOUT_VOICE_CLASSES];
const LOG_SET = CLASSES.indexOf('log_set');

function zeroRows(dimension: number, count = CLASSES.length): number[][] {
  return Array.from({ length: count }, () => new Array(dimension).fill(0));
}

function syntheticFile(overrides: Record<string, unknown> = {}) {
  const weights = zeroRows(3);
  weights[LOG_SET] = [1, 0, 0];
  return {
    format: 'musclog-workout-voice',
    version: 1,
    smoke: false,
    encoderSha256: SHA,
    trainedOn: { sentences: 60, perClass: { log_set: 10, none: 10 } },
    classes: [...CLASSES],
    dimension: 3,
    weights,
    bias: CLASSES.map((label) => (label === 'log_set' ? 0 : -10)),
    ...overrides,
  };
}

function headFrom(overrides: Record<string, unknown> = {}): WorkoutVoiceHead {
  const head = parseWorkoutVoiceHead(syntheticFile(overrides), SHA);
  if (!head) {
    throw new Error('synthetic head should parse');
  }
  return head;
}

describe('parseWorkoutVoiceHead', () => {
  it('ships either the placeholder or a full head trained on the published encoder', () => {
    const file: object = shippedHead;
    const usable = parseWorkoutVoiceHead(file, encoderRecord.sha256) !== null;

    expect(usable).toBe(!('untrained' in file));
  });

  it('returns null for non-object input', () => {
    expect(parseWorkoutVoiceHead(null, SHA)).toBeNull();
    expect(parseWorkoutVoiceHead('head', SHA)).toBeNull();
    expect(parseWorkoutVoiceHead([], SHA)).toBeNull();
  });

  it('returns null for a smoke head', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ smoke: true }), SHA)).toBeNull();
  });

  it('returns null for a wrong format or version', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ format: 'other' }), SHA)).toBeNull();
    expect(parseWorkoutVoiceHead(syntheticFile({ version: 2 }), SHA)).toBeNull();
  });

  it('returns null for a mismatched encoderSha256', () => {
    expect(parseWorkoutVoiceHead(syntheticFile(), 'b'.repeat(64))).toBeNull();
  });

  it('returns null when classes are missing, extra, unknown or duplicated', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ classes: CLASSES.slice(1) }), SHA)).toBeNull();
    expect(
      parseWorkoutVoiceHead(syntheticFile({ classes: [...CLASSES, 'extra'] }), SHA)
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(
        syntheticFile({ classes: [CLASSES[0], CLASSES[0], ...CLASSES.slice(2)] }),
        SHA
      )
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(syntheticFile({ classes: ['unknown_class', ...CLASSES.slice(1)] }), SHA)
    ).toBeNull();
  });

  it('returns null for an invalid or mismatched dimension', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ dimension: 0 }), SHA)).toBeNull();
    expect(parseWorkoutVoiceHead(syntheticFile({ dimension: -3 }), SHA)).toBeNull();
    expect(parseWorkoutVoiceHead(syntheticFile({ dimension: 2.5 }), SHA)).toBeNull();
    expect(parseWorkoutVoiceHead(syntheticFile({ dimension: 4 }), SHA)).toBeNull();
  });

  it('returns null for wrong-sized or non-finite weights and bias', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ weights: [] }), SHA)).toBeNull();
    expect(parseWorkoutVoiceHead(syntheticFile({ weights: zeroRows(3, 5) }), SHA)).toBeNull();
    expect(
      parseWorkoutVoiceHead(
        syntheticFile({ weights: CLASSES.map((_, index) => (index === 0 ? [1, 0] : [0, 0, 0])) }),
        SHA
      )
    ).toBeNull();

    const nanWeights = zeroRows(3);
    nanWeights[LOG_SET] = [Number.NaN, 0, 0];
    expect(parseWorkoutVoiceHead(syntheticFile({ weights: nanWeights }), SHA)).toBeNull();

    expect(parseWorkoutVoiceHead(syntheticFile({ bias: [0, 0] }), SHA)).toBeNull();
    expect(
      parseWorkoutVoiceHead(
        syntheticFile({ bias: CLASSES.map((_, index) => (index === 0 ? Infinity : 0)) }),
        SHA
      )
    ).toBeNull();
  });

  it('returns null for invalid trainedOn metadata', () => {
    expect(parseWorkoutVoiceHead(syntheticFile({ trainedOn: null }), SHA)).toBeNull();
    expect(
      parseWorkoutVoiceHead(syntheticFile({ trainedOn: { sentences: 0, perClass: {} } }), SHA)
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(syntheticFile({ trainedOn: { sentences: -1, perClass: {} } }), SHA)
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(
        syntheticFile({ trainedOn: { sentences: Number.NaN, perClass: {} } }),
        SHA
      )
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(syntheticFile({ trainedOn: { sentences: 10, perClass: [] } }), SHA)
    ).toBeNull();
    expect(
      parseWorkoutVoiceHead(
        syntheticFile({ trainedOn: { sentences: 10, perClass: { log_set: Number.NaN } } }),
        SHA
      )
    ).toBeNull();
  });

  it('accepts a valid trained head in canonical or permuted order of the 6 exact classes', () => {
    const canonical = parseWorkoutVoiceHead(syntheticFile(), SHA);
    expect(canonical).not.toBeNull();
    expect(canonical?.classes).toEqual(CLASSES);
    expect(canonical?.dimension).toBe(3);

    const permuted = [...CLASSES].reverse();
    const head = parseWorkoutVoiceHead(
      syntheticFile({
        classes: permuted,
        weights: permuted.map((label) => (label === 'log_set' ? [1, 0, 0] : [0, 0, 0])),
        bias: permuted.map((label) => (label === 'log_set' ? 0 : -10)),
      }),
      SHA
    );
    expect(head).not.toBeNull();
    expect(head?.classes).toEqual(permuted);
  });
});

describe('classifyWorkoutVoice', () => {
  it('L2-normalizes the embedding before scoring', () => {
    const head = headFrom({
      bias: CLASSES.map(() => 0),
    });

    const unscaled = classifyWorkoutVoice([3, 4, 0], head);
    const unitVec = classifyWorkoutVoice([0.6, 0.8, 0], head);

    expect(unscaled).not.toBeNull();
    expect(unitVec).not.toBeNull();
    expect(unscaled?.label).toBe('log_set');
    expect(unscaled?.probability).toBeCloseTo(unitVec?.probability ?? 0, 9);
  });

  it('computes softmax probabilities summing to 1 and returns the top class', () => {
    const equalHead = headFrom({
      weights: zeroRows(3),
      bias: CLASSES.map(() => 0),
    });
    const equalRoute = classifyWorkoutVoice([1, 0, 0], equalHead);
    expect(equalRoute?.probability).toBeCloseTo(1 / CLASSES.length, 9);

    const scores = [1, 0, 0, 0, 0, -10];
    const head = headFrom({
      weights: CLASSES.map((label) => (label === 'log_set' ? [1, 0, 0] : [0, 0, 0])),
      bias: CLASSES.map((label) => (label === 'none' ? -10 : 0)),
    });
    const route = classifyWorkoutVoice([1, 0, 0], head);
    const exps = scores.map((s) => Math.exp(s));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    const expectedShares = exps.map((e) => e / sumExp);

    expect(expectedShares.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(route).not.toBeNull();
    expect(route?.label).toBe('log_set');
    expect(route?.probability).toBeCloseTo(expectedShares[0], 9);
  });

  it('returns null for wrong dimension, zero vector, or non-finite embedding', () => {
    const head = headFrom();

    expect(classifyWorkoutVoice([1, 0], head)).toBeNull();
    expect(classifyWorkoutVoice([1, 0, 0, 0], head)).toBeNull();
    expect(classifyWorkoutVoice([0, 0, 0], head)).toBeNull();
    expect(classifyWorkoutVoice([Number.NaN, 0, 0], head)).toBeNull();
    expect(classifyWorkoutVoice([Infinity, 0, 0], head)).toBeNull();
  });
});

describe('decideWorkoutVoice', () => {
  it('returns the label when non-none and probability >= threshold', () => {
    expect(decideWorkoutVoice({ label: 'log_set', probability: 0.8 }, 0.65)).toBe('log_set');
    expect(decideWorkoutVoice({ label: 'rest_timer', probability: 0.65 }, 0.65)).toBe('rest_timer');
  });

  it('returns null when label is none even at 0.99 probability', () => {
    expect(decideWorkoutVoice({ label: 'none', probability: 0.99 }, 0.65)).toBeNull();
  });

  it('returns null when route is null or probability < threshold', () => {
    expect(decideWorkoutVoice(null, 0.65)).toBeNull();
    expect(decideWorkoutVoice({ label: 'skip_set', probability: 0.649 }, 0.65)).toBeNull();
  });

  it('uses trainingRules.workoutVoice.confidenceThreshold by default', () => {
    const threshold = trainingRules.workoutVoice.confidenceThreshold;

    expect(decideWorkoutVoice({ label: 'next_exercise', probability: threshold })).toBe(
      'next_exercise'
    );
    expect(
      decideWorkoutVoice({ label: 'next_exercise', probability: threshold - 0.001 })
    ).toBeNull();
  });
});

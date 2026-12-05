import { decideLabels } from '@/utils/coachContext/labels';
import {
  type CoachContextHead,
  parseCoachContextHead,
  scoreCoachContext,
} from '@/utils/coachContext/head';

const SHA = 'a'.repeat(64);
const LABELS = [
  'today_food',
  'food_history',
  'lift_history',
  'recent_training',
  'muscle_load',
  'plan',
  'body',
  'goals',
  'review_state',
  'app_help',
  'none',
];
const LIFT = LABELS.indexOf('lift_history');

function zeroRows(dimension: number): number[][] {
  return LABELS.map(() => new Array(dimension).fill(0));
}

function syntheticFile(overrides: Record<string, unknown> = {}) {
  const weights = zeroRows(3);
  weights[LIFT] = [1, 0, 0];
  return {
    format: 'musclog-coach-context',
    version: 1,
    smoke: false,
    encoderSha256: SHA,
    trainedOn: { sentences: 10, perLabel: { lift_history: 4 } },
    labels: [...LABELS],
    dimension: 3,
    threshold: 0.5,
    weights,
    bias: LABELS.map((label) => (label === 'lift_history' ? 0 : -10)),
    ...overrides,
  };
}

function headFrom(overrides: Record<string, unknown> = {}): CoachContextHead {
  const head = parseCoachContextHead(syntheticFile(overrides), SHA);
  if (!head) {
    throw new Error('synthetic head should parse');
  }
  return head;
}

describe('parseCoachContextHead', () => {
  it('accepts a trained head for this encoder', () => {
    const head = parseCoachContextHead(syntheticFile(), SHA);

    expect(head).not.toBeNull();
    expect(head?.labels).toEqual(LABELS);
    expect(head?.dimension).toBe(3);
    expect(head?.threshold).toBe(0.5);
  });

  it('returns null for non-object input', () => {
    expect(parseCoachContextHead(null, SHA)).toBeNull();
    expect(parseCoachContextHead('head', SHA)).toBeNull();
    expect(parseCoachContextHead([], SHA)).toBeNull();
  });

  it('returns null for the untrained placeholder', () => {
    expect(
      parseCoachContextHead({ format: 'musclog-coach-context', version: 1, untrained: true }, SHA)
    ).toBeNull();
  });

  it('returns null for a wrong format or version', () => {
    expect(parseCoachContextHead(syntheticFile({ format: 'other' }), SHA)).toBeNull();
    expect(parseCoachContextHead(syntheticFile({ version: 2 }), SHA)).toBeNull();
  });

  it('returns null for a smoke head', () => {
    expect(parseCoachContextHead(syntheticFile({ smoke: true }), SHA)).toBeNull();
  });

  it('returns null for a head trained on another encoder', () => {
    expect(parseCoachContextHead(syntheticFile(), 'b'.repeat(64))).toBeNull();
  });

  it('returns null when labels are missing, reordered or extended', () => {
    expect(parseCoachContextHead(syntheticFile({ labels: LABELS.slice(1) }), SHA)).toBeNull();
    expect(
      parseCoachContextHead(
        syntheticFile({ labels: [LABELS[1], LABELS[0], ...LABELS.slice(2)] }),
        SHA
      )
    ).toBeNull();
    expect(parseCoachContextHead(syntheticFile({ labels: [...LABELS, 'extra'] }), SHA)).toBeNull();
  });

  it('returns null for empty or wrong-sized weights', () => {
    expect(parseCoachContextHead(syntheticFile({ weights: [] }), SHA)).toBeNull();
    expect(parseCoachContextHead(syntheticFile({ weights: zeroRows(3).slice(1) }), SHA)).toBeNull();
    expect(
      parseCoachContextHead(
        syntheticFile({ weights: LABELS.map((_, index) => (index === 0 ? [1, 0] : [0, 0, 0])) }),
        SHA
      )
    ).toBeNull();
  });

  it('returns null for a bad dimension', () => {
    expect(parseCoachContextHead(syntheticFile({ dimension: 0 }), SHA)).toBeNull();
    expect(parseCoachContextHead(syntheticFile({ dimension: 2.5 }), SHA)).toBeNull();
    expect(parseCoachContextHead(syntheticFile({ dimension: 4 }), SHA)).toBeNull();
  });

  it('returns null for a bias of the wrong length', () => {
    expect(parseCoachContextHead(syntheticFile({ bias: [0, 0] }), SHA)).toBeNull();
  });

  it('returns null for non-finite numbers', () => {
    const weights = zeroRows(3);
    weights[LIFT] = [Number.NaN, 0, 0];
    expect(parseCoachContextHead(syntheticFile({ weights }), SHA)).toBeNull();
    expect(
      parseCoachContextHead(
        syntheticFile({ bias: LABELS.map((_, index) => (index === 0 ? Infinity : 0)) }),
        SHA
      )
    ).toBeNull();
  });
});

describe('scoreCoachContext', () => {
  it('applies a sigmoid to the dot product of the unit-length embedding', () => {
    const head = headFrom();
    const scores = scoreCoachContext([1, 0, 0], head);

    expect(scores?.lift_history).toBeCloseTo(1 / (1 + Math.exp(-1)), 6);
    expect(scores?.today_food).toBeCloseTo(1 / (1 + Math.exp(10)), 9);
  });

  it('normalizes a raw vector before scoring', () => {
    const head = headFrom();
    const scores = scoreCoachContext([3, 4, 0], head);

    expect(scores?.lift_history).toBeCloseTo(1 / (1 + Math.exp(-0.6)), 6);
  });

  it('returns null for a wrong length, a zero vector or non-finite values', () => {
    const head = headFrom();

    expect(scoreCoachContext([1, 0], head)).toBeNull();
    expect(scoreCoachContext([0, 0, 0], head)).toBeNull();
    expect(scoreCoachContext([Number.NaN, 0, 0], head)).toBeNull();
  });

  it('routes to lift_history for a vector built to fire it', () => {
    const head = headFrom({
      weights: LABELS.map((label) => (label === 'lift_history' ? [20, 0, 0] : [0, 0, 0])),
      bias: LABELS.map((label) => (label === 'lift_history' ? 0 : -10)),
    });
    const scores = scoreCoachContext([1, 0, 0], head);

    expect(scores).not.toBeNull();
    expect(decideLabels(scores ?? {})).toEqual({ kind: 'routed', labels: ['lift_history'] });
  });
});

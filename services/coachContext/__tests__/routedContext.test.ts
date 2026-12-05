import type { AssembledContext } from '@/services/coachContext/assemble';
import {
  loadRoutedCoachContext,
  type RoutedContextDeps,
  resetRoutedContextForTests,
} from '@/services/coachContext/routedContext';
import type { CoachContextHead } from '@/utils/coachContext/head';
import { COACH_CONTEXT_LABELS } from '@/utils/coachContext/labels';
import { handleError } from '@/utils/handleError';
import { coachRules } from '@/utils/rules/coach';

jest.mock('@/database/services/SettingsService', () => ({
  SettingsService: { getUnits: jest.fn(async () => 'metric') },
}));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));
jest.mock('@/services/messageEmbedding', () => ({ embedMessage: jest.fn() }));
jest.mock('@/services/coachContext/assemble', () => ({ assembleCoachContext: jest.fn() }));

const head: CoachContextHead = {
  format: 'musclog-coach-context',
  version: 1,
  smoke: false,
  encoderSha256: 'x',
  trainedOn: { sentences: 1, perLabel: {} },
  labels: [...COACH_CONTEXT_LABELS],
  dimension: 2,
  threshold: 0.5,
  weights: COACH_CONTEXT_LABELS.map((label) => (label === 'body' ? [20, 0] : [0, 0])),
  bias: COACH_CONTEXT_LABELS.map(() => -10),
} as unknown as CoachContextHead;

const routed: AssembledContext = {
  kind: 'routed',
  text: 'BODY',
  labels: ['body'],
  shrunk: [],
  dropped: [],
};

function deps(overrides: Partial<RoutedContextDeps> = {}): RoutedContextDeps {
  return {
    head: () => head,
    embed: jest.fn(async () => [1, 0]),
    assemble: jest.fn(async () => routed),
    ...overrides,
  };
}

const input = {
  message: 'have I lost weight lately',
  conversation: 'general',
  language: 'en-US',
  budgetChars: 3000,
  leavesDevice: true,
};

beforeEach(() => resetRoutedContextForTests());

describe('loadRoutedCoachContext', () => {
  it('scores the embedding, decides the labels and assembles with that same vector', async () => {
    const d = deps();

    await expect(loadRoutedCoachContext(input, d)).resolves.toBe(routed);
    expect(d.assemble).toHaveBeenCalledWith(
      expect.objectContaining({
        decision: { kind: 'routed', labels: ['body'] },
        embedding: [1, 0],
        budgetChars: 3000,
        leavesDevice: true,
      })
    );
  });

  it('falls back when there is no trained head or no encoder', async () => {
    const noHead = deps({ head: () => null });
    const noEncoder = deps({ embed: jest.fn(async () => null) });

    await expect(loadRoutedCoachContext(input, noHead)).resolves.toEqual({ kind: 'fallback' });
    expect(noHead.embed).not.toHaveBeenCalled();
    await expect(loadRoutedCoachContext(input, noEncoder)).resolves.toEqual({ kind: 'fallback' });
    expect(noEncoder.assemble).not.toHaveBeenCalled();
  });

  it('falls back and reports quietly when anything throws', async () => {
    const failure = new Error('boom');
    const broken = deps({
      assemble: jest.fn(async () => {
        throw failure;
      }),
    });

    await expect(loadRoutedCoachContext(input, broken)).resolves.toEqual({ kind: 'fallback' });
    expect(handleError).toHaveBeenCalledWith(failure, 'coachContext.route', {
      showSnackbar: false,
    });
  });

  it('carries the previous labels into a short follow-up the head cannot place', async () => {
    const d = deps();
    await loadRoutedCoachContext(input, d);
    const silent = deps({ embed: jest.fn(async () => [0, 1]) });

    await loadRoutedCoachContext(
      { ...input, message: 'and last week?', previousUserMessage: input.message },
      silent
    );

    expect(coachRules.routing.followUpMode).toBe('carry');
    expect(silent.assemble).toHaveBeenCalledWith(
      expect.objectContaining({ decision: { kind: 'routed', labels: ['body'] } })
    );
  });

  it('does not carry labels decided in another conversation into a follow-up', async () => {
    await loadRoutedCoachContext({ ...input, conversation: 'nutrition' }, deps());
    const silent = deps({ embed: jest.fn(async () => [0, 1]) });

    await loadRoutedCoachContext(
      { ...input, message: 'and last week?', previousUserMessage: input.message },
      silent
    );

    expect(silent.assemble).toHaveBeenCalledWith(
      expect.objectContaining({ decision: { kind: 'uncertain' } })
    );
  });

  it('does not carry labels decided for another message into a follow-up', async () => {
    await loadRoutedCoachContext({ ...input, message: 'how is my bench going' }, deps());
    const silent = deps({ embed: jest.fn(async () => [0, 1]) });

    await loadRoutedCoachContext(
      { ...input, message: 'and yesterday?', previousUserMessage: 'have I lost weight lately' },
      silent
    );

    expect(silent.assemble).toHaveBeenCalledWith(
      expect.objectContaining({ decision: { kind: 'uncertain' } })
    );
  });

  it('removes skipped labels before assembling, and falls back to none when nothing is left', async () => {
    const bothHead = {
      ...head,
      weights: COACH_CONTEXT_LABELS.map((label) =>
        label === 'body' || label === 'recent_training' ? [20, 0] : [0, 0]
      ),
    } as unknown as CoachContextHead;
    const d = deps({ head: () => bothHead });

    await loadRoutedCoachContext({ ...input, skipLabels: ['recent_training'] }, d);
    expect(d.assemble).toHaveBeenLastCalledWith(
      expect.objectContaining({ decision: { kind: 'routed', labels: ['body'] } })
    );

    const onlyRecent = deps({
      head: () =>
        ({
          ...head,
          weights: COACH_CONTEXT_LABELS.map((label) =>
            label === 'recent_training' ? [20, 0] : [0, 0]
          ),
        }) as unknown as CoachContextHead,
    });
    await loadRoutedCoachContext({ ...input, skipLabels: ['recent_training'] }, onlyRecent);
    expect(onlyRecent.assemble).toHaveBeenLastCalledWith(
      expect.objectContaining({ decision: { kind: 'none' } })
    );
  });

  it('does not carry into a long message, which falls back instead', async () => {
    await loadRoutedCoachContext(input, deps());
    const silent = deps({ embed: jest.fn(async () => [0, 1]) });

    await loadRoutedCoachContext(
      { ...input, message: 'tell me everything about my training week' },
      silent
    );

    expect(silent.assemble).toHaveBeenCalledWith(
      expect.objectContaining({ decision: { kind: 'uncertain' } })
    );
  });
});

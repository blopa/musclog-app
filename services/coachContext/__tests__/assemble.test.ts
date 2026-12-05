import {
  assembleCoachContext,
  type AssembleDeps,
  type AssembleInput,
} from '@/services/coachContext/assemble';
import { handleError } from '@/utils/handleError';
import { COACH_DATA_LABELS, type CoachDataLabel } from '@/utils/rules/coach';
import { bothForms } from '@/utils/coachContext/contextSources';
import type { RetrievedContext, Retriever } from '@/utils/coachContext/types';

jest.mock('@/services/coachContext/registry', () => ({ COACH_RETRIEVERS: {} }));
jest.mock('@/services/coachContext/exerciseResolver', () => ({ resolveExercise: jest.fn() }));
jest.mock('@/utils/handleError', () => ({ handleError: jest.fn(async () => undefined) }));

type Setup = AssembleInput & AssembleDeps;

const run = (setup: Setup) => assembleCoachContext(setup, setup);

const NOW = new Date(2026, 11, 3, 10);

const block = (label: CoachDataLabel, long = `${label} long`, short = `${label} short`) =>
  ({
    long,
    short,
    sources: bothForms({ kind: 'body' }),
  }) satisfies RetrievedContext;

function inputWith(
  overrides: Partial<Omit<Setup, 'retrievers'>> & {
    retrievers?: Partial<Record<CoachDataLabel, Retriever>>;
  }
): Setup {
  const retrievers = Object.fromEntries(
    COACH_DATA_LABELS.map((label) => [label, jest.fn(async () => block(label))])
  ) as Record<CoachDataLabel, Retriever>;

  return {
    decision: { kind: 'routed', labels: ['body'] },
    message: 'how is my bench',
    language: 'en-US',
    units: 'metric',
    budgetChars: 10_000,
    leavesDevice: false,
    now: NOW,
    parseDate: jest.fn(() => null),
    resolveExercise: jest.fn(async () => null),
    ...overrides,
    retrievers: { ...retrievers, ...overrides.retrievers },
  };
}

describe('assembleCoachContext', () => {
  it("falls back to today's context when the router is unsure and runs nothing", async () => {
    const input = inputWith({ decision: { kind: 'uncertain' } });

    await expect(run(input)).resolves.toEqual({ kind: 'fallback' });
    expect(input.retrievers.body).not.toHaveBeenCalled();
  });

  it('answers none for chit-chat without reading anything', async () => {
    const input = inputWith({ decision: { kind: 'none' } });

    await expect(run(input)).resolves.toEqual({ kind: 'none' });
    expect(input.retrievers.body).not.toHaveBeenCalled();
  });

  it('runs only the routed retrievers and joins their blocks in priority order', async () => {
    const input = inputWith({
      decision: { kind: 'routed', labels: ['body', 'lift_history'] },
    });
    const result = await run(input);

    expect(result).toMatchObject({
      kind: 'routed',
      text: 'lift_history long\nbody long',
      labels: ['body', 'lift_history'],
      dropped: [],
    });
    expect(input.retrievers.today_food).not.toHaveBeenCalled();
  });

  it('resolves the exercise only for lift_history and the date only for dated labels', async () => {
    const exercise = { exerciseId: 'fx-bench', name: 'Bench Press', score: 1 };
    const lift = jest.fn(async () => block('lift_history'));
    const input = inputWith({
      decision: { kind: 'routed', labels: ['lift_history'] },
      resolveExercise: jest.fn(async () => exercise),
      retrievers: { lift_history: lift },
    });
    await run(input);

    expect(input.resolveExercise).toHaveBeenCalledTimes(1);
    expect(input.parseDate).not.toHaveBeenCalled();
    expect(lift).toHaveBeenCalledWith(expect.objectContaining({ exercise, date: null }));

    const dated = inputWith({
      decision: { kind: 'routed', labels: ['food_history'] },
      parseDate: jest.fn(() => ({ kind: 'day' as const, day: new Date(2026, 11, 2) })),
    });
    await run(dated);

    expect(dated.resolveExercise).not.toHaveBeenCalled();
    expect(dated.retrievers.food_history).toHaveBeenCalledWith(
      expect.objectContaining({ date: { kind: 'day', day: new Date(2026, 11, 2) } })
    );
  });

  it('tells the retrievers whether the data leaves the phone', async () => {
    const body = jest.fn(async () => block('body'));
    await run(inputWith({ leavesDevice: true, retrievers: { body } }));

    expect(body).toHaveBeenCalledWith(expect.objectContaining({ leavesDevice: true }));
  });

  it('passes the embedding through to the retrievers', async () => {
    const input = inputWith({
      decision: { kind: 'routed', labels: ['app_help'] },
      embedding: [0.1, 0.2],
    });
    await run(input);

    expect(input.retrievers.app_help).toHaveBeenCalledWith(
      expect.objectContaining({ embedding: [0.1, 0.2] })
    );
  });

  it('skips a retriever that returns nothing or throws without losing the others', async () => {
    const failure = new Error('boom');
    const input = inputWith({
      decision: { kind: 'routed', labels: ['body', 'goals', 'plan'] },
      retrievers: {
        body: jest.fn(async () => null),
        goals: jest.fn(async () => {
          throw failure;
        }),
      },
    });
    const result = await run(input);

    expect(result).toMatchObject({ kind: 'routed', text: 'plan long', labels: ['plan'] });
    expect(handleError).toHaveBeenCalledWith(failure, 'coachContext.goals', {
      showSnackbar: false,
    });
  });

  it('shrinks then drops to fit the budget and reports it', async () => {
    const input = inputWith({
      decision: { kind: 'routed', labels: ['lift_history', 'body'] },
      budgetChars: 10 + 1 + 4,
      retrievers: {
        lift_history: jest.fn(async () => block('lift_history', 'L'.repeat(10), 'l'.repeat(5))),
        body: jest.fn(async () => block('body', 'B'.repeat(20), 'b'.repeat(4))),
      },
    });
    const result = await run(input);

    expect(result).toMatchObject({
      text: `${'L'.repeat(10)}\n${'b'.repeat(4)}`,
      shrunk: ['body'],
      dropped: [],
    });
  });

  it('still answers routed with empty text when every retriever has nothing', async () => {
    const input = inputWith({
      decision: { kind: 'routed', labels: ['body'] },
      retrievers: { body: jest.fn(async () => null) },
    });

    await expect(run(input)).resolves.toMatchObject({
      kind: 'routed',
      text: '',
      labels: [],
    });
  });
});

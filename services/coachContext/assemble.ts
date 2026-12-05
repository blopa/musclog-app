import type { Units } from '@/constants/settings';
import { resolveExercise } from '@/services/coachContext/exerciseResolver';
import { COACH_RETRIEVERS } from '@/services/coachContext/registry';
import { attempt } from '@/utils/attempt';
import type { CoachContextSource } from '@/utils/coachContext/contextSources';
import { parseDateReference } from '@/utils/coachContext/dates';
import { fitContextBlocks } from '@/utils/coachContext/fitBlocks';
import type { RoutingDecision } from '@/utils/coachContext/labels';
import type {
  ContextBlock,
  DateReference,
  ExerciseMatch,
  Retriever,
  RetrieveRequest,
} from '@/utils/coachContext/types';
import type { CoachDataLabel } from '@/utils/rules/coach';

const DATE_LABELS: readonly CoachDataLabel[] = ['food_history', 'plan', 'today_food'];

export type AssembleInput = {
  decision: RoutingDecision;
  message: string;
  language: string;
  units: Units;
  budgetChars: number;
  now?: Date;
  embedding?: readonly number[] | null;
  leavesDevice: boolean;
};

export type AssembleDeps = {
  retrievers: Record<CoachDataLabel, Retriever>;
  parseDate: (message: string, language: string, now: Date) => DateReference | null;
  resolveExercise: (input: {
    message: string;
    language: string;
    embedding: readonly number[] | null;
  }) => Promise<ExerciseMatch | null>;
};

const defaultDeps: AssembleDeps = {
  retrievers: COACH_RETRIEVERS,
  parseDate: parseDateReference,
  resolveExercise,
};

export type AssembledContext =
  | { kind: 'fallback' }
  | { kind: 'none' }
  | {
      kind: 'routed';
      text: string;
      sources: CoachContextSource[];
      labels: CoachDataLabel[];
      shrunk: CoachDataLabel[];
      dropped: CoachDataLabel[];
    };

async function retrieveBlock(
  label: CoachDataLabel,
  retrieve: Retriever,
  request: RetrieveRequest
): Promise<ContextBlock | null> {
  const retrieved = await attempt(`coachContext.${label}`, () => retrieve(request), null);

  return retrieved ? { label, ...retrieved } : null;
}

export async function assembleCoachContext(
  input: AssembleInput,
  deps: AssembleDeps = defaultDeps
): Promise<AssembledContext> {
  const { decision } = input;
  if (decision.kind === 'uncertain') {
    return { kind: 'fallback' };
  }

  if (decision.kind === 'none') {
    return { kind: 'none' };
  }

  const now = input.now ?? new Date();
  const embedding = input.embedding ?? null;
  const wantsDate = decision.labels.some((label) => DATE_LABELS.includes(label));
  const wantsExercise = decision.labels.includes('lift_history');
  const exercise = wantsExercise
    ? await attempt(
        'coachContext.resolveExercise',
        () => deps.resolveExercise({ message: input.message, language: input.language, embedding }),
        null
      )
    : null;

  const request: RetrieveRequest = {
    message: input.message,
    language: input.language,
    now,
    units: input.units,
    date: wantsDate ? deps.parseDate(input.message, input.language, now) : null,
    exercise,
    embedding,
    leavesDevice: input.leavesDevice,
  };

  const blocks = (
    await Promise.all(
      decision.labels.map((label) => retrieveBlock(label, deps.retrievers[label], request))
    )
  ).filter((block): block is ContextBlock => block !== null);
  const fitted = fitContextBlocks(blocks, input.budgetChars);

  return {
    kind: 'routed',
    text: fitted.text,
    sources: fitted.sources,
    labels: blocks.map((block) => block.label).filter((label) => !fitted.dropped.includes(label)),
    shrunk: fitted.shrunk,
    dropped: fitted.dropped,
  };
}

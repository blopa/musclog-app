import type { Units } from '@/constants/settings';
import { fitContextBlocks } from '@/utils/coachContext/fitBlocks';
import type { CoachDataLabel, RoutingDecision } from '@/utils/coachContext/labels';
import type {
  ContextBlock,
  DateReference,
  ExerciseMatch,
  Retriever,
  RetrieveRequest,
} from '@/utils/coachContext/types';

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
  retrievers: Record<CoachDataLabel, Retriever>;
  parseDate: (message: string, language: string, now: Date) => DateReference | null;
  resolveExercise: (input: {
    message: string;
    language: string;
    embedding: readonly number[] | null;
  }) => Promise<ExerciseMatch | null>;
};

export type AssembledContext =
  | { kind: 'fallback' }
  | { kind: 'none' }
  | {
      kind: 'routed';
      text: string;
      labels: CoachDataLabel[];
      shrunk: CoachDataLabel[];
      dropped: CoachDataLabel[];
    };

async function safely(
  label: CoachDataLabel,
  retrieve: Retriever,
  request: RetrieveRequest
): Promise<ContextBlock | null> {
  try {
    return await retrieve(request);
  } catch (error) {
    console.warn(`[coachContext] ${label} failed:`, error);

    return null;
  }
}

export async function assembleCoachContext(input: AssembleInput): Promise<AssembledContext> {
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
    ? await input
        .resolveExercise({ message: input.message, language: input.language, embedding })
        .catch(() => null)
    : null;

  const request: RetrieveRequest = {
    message: input.message,
    language: input.language,
    now,
    units: input.units,
    date: wantsDate ? input.parseDate(input.message, input.language, now) : null,
    exercise,
    embedding,
    leavesDevice: input.leavesDevice,
  };

  const blocks = (
    await Promise.all(
      decision.labels.map((label) => safely(label, input.retrievers[label], request))
    )
  ).filter((block): block is ContextBlock => block !== null);
  const fitted = fitContextBlocks(blocks, input.budgetChars);

  return {
    kind: 'routed',
    text: fitted.text,
    labels: blocks.map((block) => block.label).filter((label) => !fitted.dropped.includes(label)),
    shrunk: fitted.shrunk,
    dropped: fitted.dropped,
  };
}

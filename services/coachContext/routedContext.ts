import { SETTINGS } from '@/constants/settingDefinitions';
import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import {
  assembleCoachContext,
  type AssembledContext,
  type AssembleInput,
} from '@/services/coachContext/assemble';
import { coachContextHead } from '@/services/coachContext/bundledData';
import { embedMessage } from '@/services/messageEmbedding';
import { type CoachContextHead, scoreCoachContext } from '@/utils/coachContext/head';
import {
  carryForward,
  decideLabels,
  isFollowUp,
  type RoutingDecision,
} from '@/utils/coachContext/labels';
import { handleError } from '@/utils/handleError';
import { type CoachDataLabel, coachRules } from '@/utils/rules/coach';

export type RoutedContextInput = {
  message: string;
  conversation: string;
  previousUserMessage?: string | null;
  language: string;
  units?: Units;
  budgetChars: number;
  skipLabels?: readonly CoachDataLabel[];
  leavesDevice: boolean;
  now?: Date;
};

export type RoutedContextDeps = {
  head: () => CoachContextHead | null;
  embed: (text: string) => Promise<readonly number[] | null>;
  assemble: (input: AssembleInput) => Promise<AssembledContext>;
};

const defaultDeps: RoutedContextDeps = {
  head: coachContextHead.get,
  embed: embedMessage,
  assemble: (input) => assembleCoachContext(input),
};

const lastDecisions = new Map<string, { decision: RoutingDecision; message: string }>();

export function resetRoutedContextForTests(): void {
  lastDecisions.clear();
}

function withoutSkippedLabels(
  decision: RoutingDecision,
  skipLabels: readonly CoachDataLabel[] | undefined
): RoutingDecision {
  if (decision.kind !== 'routed' || !skipLabels?.length) {
    return decision;
  }

  const labels = decision.labels.filter((label) => !skipLabels.includes(label));

  return labels.length > 0 ? { kind: 'routed', labels } : { kind: 'none' };
}

function textToEmbed(input: RoutedContextInput): string {
  const { followUpMode } = coachRules.routing;
  if (followUpMode === 'twoTurns' && input.previousUserMessage && isFollowUp(input.message)) {
    return `${input.previousUserMessage} ${input.message}`;
  }

  return input.message;
}

export async function loadRoutedCoachContext(
  input: RoutedContextInput,
  deps: RoutedContextDeps = defaultDeps
): Promise<AssembledContext> {
  try {
    const head = deps.head();
    if (!head) {
      return { kind: 'fallback' };
    }

    const embedding = await deps.embed(textToEmbed(input));
    const scores = embedding ? scoreCoachContext(embedding, head) : null;
    if (!embedding || !scores) {
      return { kind: 'fallback' };
    }

    let decision = decideLabels(scores);
    if (coachRules.routing.followUpMode === 'carry') {
      const last = lastDecisions.get(input.conversation);
      const previous =
        last && input.previousUserMessage?.trim() === last.message.trim() ? last.decision : null;
      decision = carryForward(decision, previous, input.message);
    }

    lastDecisions.set(input.conversation, { decision, message: input.message });

    const assembled = await deps.assemble({
      decision: withoutSkippedLabels(decision, input.skipLabels),
      message: input.message,
      language: input.language,
      units: input.units ?? (await SettingsService.get(SETTINGS.units)),
      budgetChars: input.budgetChars,
      embedding,
      leavesDevice: input.leavesDevice,
      now: input.now,
    });

    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.log(
        '[coachContext]',
        decision.kind,
        decision.kind === 'routed' ? decision.labels.join(',') : '',
        assembled.kind === 'routed'
          ? `${assembled.text.length} chars, shrunk ${assembled.shrunk.join(',') || '-'}, dropped ${assembled.dropped.join(',') || '-'}`
          : ''
      );
    }

    return assembled;
  } catch (error) {
    handleError(error, 'coachContext.route', { showSnackbar: false });

    return { kind: 'fallback' };
  }
}

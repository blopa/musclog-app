import type { Units } from '@/constants/settings';
import { SettingsService } from '@/database/services/SettingsService';
import type { AssembledContext } from '@/services/coachContext/assemble';
import { loadCoachContextHead } from '@/services/coachContext/headStore';
import { routedCoachContext } from '@/services/coachContext/registry';
import { embedMessage } from '@/services/messageEmbedding';
import { type CoachContextHead, scoreCoachContext } from '@/utils/coachContext/head';
import {
  carryForward,
  decideLabels,
  isFollowUp,
  type RoutingDecision,
} from '@/utils/coachContext/labels';
import { coachRules } from '@/utils/rules/coach';

export type RoutedContextInput = {
  message: string;
  previousUserMessage?: string | null;
  language: string;
  units?: Units;
  budgetChars: number;
  now?: Date;
};

export type RoutedContextDeps = {
  head: () => CoachContextHead | null;
  embed: (text: string) => Promise<readonly number[] | null>;
  assemble: typeof routedCoachContext;
};

const defaultDeps: RoutedContextDeps = {
  head: loadCoachContextHead,
  embed: embedMessage,
  assemble: routedCoachContext,
};

let lastDecision: RoutingDecision | null = null;

export function resetRoutedContextForTests(): void {
  lastDecision = null;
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
      decision = carryForward(decision, lastDecision, input.message);
    }

    lastDecision = decision;

    const assembled = await deps.assemble({
      decision,
      message: input.message,
      language: input.language,
      units: input.units ?? (await SettingsService.getUnits()),
      budgetChars: input.budgetChars,
      embedding,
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
    console.warn('[coachContext] routing failed, using the full context:', error);

    return { kind: 'fallback' };
  }
}

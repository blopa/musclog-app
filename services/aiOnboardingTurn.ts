import { DEFAULT_LANG } from '@/lang/lang';
import { AiService } from '@/services/AiService';
import { type ChatMessage, toHistory } from '@/utils/aiOnboarding/chatState';
import type { FieldIssue, FieldKey, OnboardingAnswersDraft } from '@/utils/aiOnboarding/contract';
import type { AiOnboardingMode } from '@/utils/aiOnboarding/draftStorage';
import { mergeAnswers } from '@/utils/aiOnboarding/merge';
import { buildChatSystemPrompt } from '@/utils/aiOnboarding/prompts';
import { buildTurnJsonSchema, parseAiTurn } from '@/utils/aiOnboarding/turnSchema';
import type { CoachAIProvider } from '@/utils/coachAI';
import { sendStructuredChatTurn } from '@/utils/structuredChat';

const COMPACT_PROVIDERS = new Set<CoachAIProvider>(['on-device', 'local']);

const REPAIR_NOTE =
  '\n\nYour previous reply could not be read. Reply again with ONLY a JSON object that matches the schema exactly.';

export type OnboardingTurnInput = {
  provider: CoachAIProvider | null;
  mode: AiOnboardingMode;
  answers: OnboardingAnswersDraft;
  rejected: FieldIssue[];
  history: ChatMessage[];
  message: string;
  signal: AbortSignal;
};

export type OnboardingTurnOutcome =
  | {
      kind: 'reply';
      reply: string;
      answers: OnboardingAnswersDraft;
      rejected: FieldIssue[];
      askedFields: FieldKey[];
      readyForReview: boolean;
    }
  | { kind: 'unavailable' }
  | { kind: 'malformed' };

export async function runOnboardingTurn(
  input: OnboardingTurnInput
): Promise<OnboardingTurnOutcome> {
  const config = input.provider ? await AiService.getAiConfigForProvider(input.provider) : null;
  if (!config) {
    return { kind: 'unavailable' };
  }

  const ask = async (repair: boolean) => {
    const result = await sendStructuredChatTurn(
      { ...config, signal: input.signal },
      {
        operation: 'aiOnboardingTurn',
        systemPrompt:
          buildChatSystemPrompt({
            mode: input.mode,
            language: config.language ?? DEFAULT_LANG,
            draft: input.answers,
            compact: COMPACT_PROVIDERS.has(config.provider),
            today: new Date(),
            rejected: input.rejected,
          }) + (repair ? REPAIR_NOTE : ''),
        history: toHistory(input.history),
        userMessage: input.message,
        buildSchema: buildTurnJsonSchema,
        schemaName: 'onboarding_turn',
      }
    );

    return result.kind === 'ok' ? parseAiTurn(result.value, new Date()) : ({ ok: false } as const);
  };

  let parsed = await ask(false);
  if (!parsed.ok) {
    parsed = await ask(true);
  }

  if (!parsed.ok) {
    return { kind: 'malformed' };
  }

  return {
    kind: 'reply',
    reply: parsed.reply,
    answers: mergeAnswers(input.answers, parsed.draftPatch).draft,
    rejected: parsed.rejected,
    askedFields: parsed.askedFields,
    readyForReview: parsed.readyForReview,
  };
}

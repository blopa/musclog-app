import i18n, { DEFAULT_LANG } from '@/lang/lang';
import { rethrowUserFacingAiError } from '@/utils/aiErrors';
import {
  AiCreditsError,
  type ChatHistoryEntry,
  type CoachAIConfig,
  GatewayRateLimitError,
  isAiCreditsError,
  normalizeHistory,
  reportAiError,
  requestStructured,
  truncateHistoryByBudget,
} from '@/utils/coachAI';
import { type StructuredResult } from '@/utils/localReplyShape';
import { prompts, promptText } from '@/utils/promptText';
import { contextCharsFor } from '@/utils/providerPolicy';
import type { StructuredDialect } from '@/utils/structuredDialect';

export type StructuredTurnRequest = {
  operation: string;
  systemPrompt: string;
  history: ChatHistoryEntry[];
  userMessage: string;
  buildSchema: (dialect: StructuredDialect) => object;
  schemaName: string;
};

const STRUCTURED_TURN_MAX_USER_CHARS = 2000;

export async function sendStructuredChatTurn(
  config: CoachAIConfig,
  request: StructuredTurnRequest
): Promise<StructuredResult> {
  const lang = config.language ?? DEFAULT_LANG;
  const userMessage = request.userMessage.trim().slice(0, STRUCTURED_TURN_MAX_USER_CHARS);
  const languageLine = promptText(prompts.requests.languageLine, { language: lang });
  const systemPrompt = `${request.systemPrompt}\n\n${languageLine} ${prompts.requests.structuredLanguageNote}`;

  const budget = contextCharsFor(config) - systemPrompt.length - userMessage.length;
  const history = normalizeHistory(
    budget > 0 ? truncateHistoryByBudget(request.history, budget) : []
  );
  // Providers want the conversation to open with the person, not the assistant.
  while (history.length > 0 && history[0].role === 'coach') {
    history.shift();
  }

  try {
    return await requestStructured(config, {
      task: 'chat',
      ...request,
      systemPrompt,
      history,
      userMessage,
    });
  } catch (error) {
    rethrowUserFacingAiError(error);
    reportAiError(error, `coachAI.sendStructuredChatTurn[${request.operation}]`);

    if (isAiCreditsError(error)) {
      throw config.provider === 'gateway'
        ? new GatewayRateLimitError(i18n.t('errors.gatewayDailyLimitError'))
        : new AiCreditsError(i18n.t('errors.aiCreditsError'));
    }

    throw error;
  }
}

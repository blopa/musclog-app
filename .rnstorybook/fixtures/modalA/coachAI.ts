// No configured account, model inference, telemetry, or outbound requests in Storybook.
import { action } from 'storybook/actions';

import type {
  ChatHistoryEntry,
  CoachAIConfig,
  CoachStream,
  FollowUp,
  OnDeviceConfig,
} from '@/utils/coachAI';
import type { StructuredResult } from '@/utils/localReplyShape';

export class AiCreditsError extends Error {}
export class GatewayRateLimitError extends AiCreditsError {}
export const isAiCreditsError = (error: unknown) => error instanceof AiCreditsError;
export const reportAiError = () => {};

export const isOnDeviceConfig = (config: CoachAIConfig): config is OnDeviceConfig =>
  config.provider === 'on-device';
export const thinkingLevelFor = async () => 'off' as const;
export const logLlmDebugEvent = async () => {};

export const normalizeHistory = (history: readonly ChatHistoryEntry[]) =>
  history.map((entry) => ({ ...entry }));
export const truncateHistoryByBudget = (history: readonly ChatHistoryEntry[]) => [...history];
export function followUpOf<R extends { history: ChatHistoryEntry[]; userMessage: string }>(
  request: R,
  followUp: FollowUp
): R {
  return { ...request, userMessage: `${request.userMessage}\n\n${followUp.instruction}` };
}

export const schemaOfFunction = (fns: readonly { parameters?: unknown }[]) =>
  fns[0]?.parameters ?? {};
export const repairStructuredWithModel = async () => null;
export const mealSchemaDialect = () => 'optional' as const;
export async function requestStructured<T>(): Promise<StructuredResult<T>> {
  action('AI request (disabled in catalogue)')();
  return { kind: 'malformed', raw: '' };
}

export const requestStructuredOnce = requestStructured;
export const requestNativeToolCall = async () => ({ text: '', toolCalls: [] });
export async function generateStructured<T>(): Promise<T | null> {
  return null;
}

export const prepareMealImages = async () => [];
export const generateWithImagesStructured = generateStructured;
export const foundationFoodsFor = async () => null;
export async function sendCoachMessage(
  _config: CoachAIConfig,
  _history: ChatHistoryEntry[],
  _message: string,
  _context?: unknown,
  stream?: CoachStream
) {
  const msg4User = 'This is a fictional Storybook coach response. No AI request was sent.';
  stream?.onText(msg4User);
  return { msg4User };
}

export async function generateInsight() {
  return 'Storybook preview insight. No AI request was sent.';
}

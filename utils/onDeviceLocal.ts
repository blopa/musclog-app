import type {
  LocalChatMessage,
  LocalGenerateParams,
  LocalToolCall,
  LocalToolDefinition,
} from '@/services/localModels/llamaRuntime';

export type LocalMessage = { role: 'user' | 'assistant'; content: string };

function runtime(): typeof import('@/services/localModels/llamaRuntime') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/localModels/llamaRuntime');
}

function toMessages(messages: LocalMessage[], systemPrompt: string | undefined) {
  return [
    ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
    ...messages,
  ];
}

type OnUsage = LocalGenerateParams['onUsage'];

export async function sendLocalMessage(
  messages: LocalMessage[],
  systemPrompt: string | undefined,
  signal?: AbortSignal,
  onUsage?: OnUsage
): Promise<string> {
  const result = await runtime().generateWithLocalModel({
    messages: toMessages(messages, systemPrompt),
    signal,
    onUsage,
  });

  return result.text;
}

export async function streamLocalMessage(
  messages: LocalMessage[],
  systemPrompt: string | undefined,
  onDelta: (delta: string) => void,
  signal?: AbortSignal,
  onUsage?: OnUsage
): Promise<string> {
  const result = await runtime().generateWithLocalModel({
    messages: toMessages(messages, systemPrompt),
    onDelta,
    signal,
    onUsage,
  });

  return result.text;
}

export async function sendLocalStructuredRaw(
  messages: LocalMessage[],
  systemPrompt: string | undefined,
  schema: object,
  options: Pick<
    LocalGenerateParams,
    'image' | 'signal' | 'maxTokens' | 'temperature' | 'onDelta' | 'onUsage'
  > = {}
): Promise<string> {
  const result = await runtime().generateWithLocalModel({
    messages: toMessages(messages, systemPrompt),
    schema,
    temperature: 0,
    ...options,
  });

  return result.text;
}

export async function sendLocalToolCall(
  messages: LocalChatMessage[],
  tools: LocalToolDefinition[],
  options: Pick<LocalGenerateParams, 'signal' | 'onDelta' | 'onUsage'> = {}
): Promise<{ text: string; toolCalls: LocalToolCall[] }> {
  const result = await runtime().generateWithLocalModel({
    messages,
    tools,
    temperature: 0,
    ...options,
  });

  return { text: result.text, toolCalls: result.toolCalls ?? [] };
}

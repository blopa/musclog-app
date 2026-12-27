import type Anthropic from '@anthropic-ai/sdk';
import type { Content, Part } from '@google/genai';
import type OpenAI from 'openai';

import { MUSCLOG_GATEWAY_MAX_TOKENS, MUSCLOG_GATEWAY_PROVIDER } from '@/constants/gateway';
import { SETTINGS } from '@/constants/settingDefinitions';
import type { MicrosData } from '@/database/models/Food';
import { DebugDumpService } from '@/database/services/DebugDumpService';
import { SettingsService } from '@/database/services/SettingsService';
import i18n, { DEFAULT_LANG } from '@/lang/lang';
import { loadRoutedCoachContext } from '@/services/coachContext/routedContext';
import type {
  LocalChatMessage,
  LocalToolCall,
  LocalToolDefinition,
} from '@/services/localModels/llamaRuntime';
import {
  type CoachContextReport,
  mergeCoachContextSources,
} from '@/utils/coachContext/contextSources';
import { dataBudgetChars } from '@/utils/coachContext/fitBlocks';
import { type CustomHeader, customHeadersFetch } from '@/utils/customHeaders';
import type { VolumeEntry } from '@/utils/foodVolume';
import { type HostedErrorKind, hostedErrorKindOf } from '@/utils/hostedAiError';
import type { PremiumActionFailure } from '@/utils/premium/premiumState';
import type { CoachDataLabel } from '@/utils/rules/coach';
import { coachRules } from '@/utils/rules/coach';

import { type AiEffort, type AiTask, effortFor, type ReasoningEffortValue } from './aiEffort';
import {
  AiCancelledError,
  aiErrorTags,
  AiInvalidKeyError,
  AiTimeoutError,
  isAiConnectionError,
  isAiProviderOutage,
  OnDeviceUnavailableError,
  rethrowUserFacingAiError,
} from './aiErrors';
import { type FailoverPlan, recordProviderFailure, withFailover } from './aiFailover';
import { reviewAndRevise, sameValue } from './aiPasses';
import { getChatReviewInstruction, getInsightFactCheckInstruction } from './aiReviewPrompts';
import { reportAiEvent } from './aiTelemetry';
import { effectiveThinkingLevel, THINKING_PIPELINE, type ThinkingLevel } from './aiThinkingLevel';
import {
  type HistoryTurn,
  streamableReplyText,
  stripLeadingTimeTags,
  tagTurnsWithTime,
  withoutCopiedTimeTags,
} from './coachHistory';
import { createCopyGate, isCopiedReply } from './copiedReply';
import { withGatewayProviderPin } from './gatewayRouting';
import { handleError } from './handleError';
import { readJsonStringField } from './jsonStringFieldStream';
import { withLlmRetry } from './llmRetry';
import type { LlmRequest } from './llmRetryTypes';
import { extractLlmUsage, type LlmUsage, mergeLlmUsage, recordLlmUsage } from './llmUsage';
import {
  checkStructuredShape,
  jsonRepairMessage,
  jsonRepairPrompt,
  MAX_JSON_REPAIR_INPUT_CHARS,
  parseStructuredJson,
  stripStreamingTemplateTokens,
  stripTemplateTokens,
  type StructuredResult,
} from './localReplyShape';
import type { MealImage } from './mealImages';
import { ungroundedFigures } from './numberGrounding';
import { sendOnDeviceMessage, sendOnDeviceStructured, streamOnDeviceMessage } from './onDeviceAi';
import type { OnDeviceEngine } from './onDeviceEngine';
import {
  sendLocalMessage,
  sendLocalStructuredRaw,
  sendLocalToolCall,
  streamLocalMessage,
} from './onDeviceLocal';
import { mentionsPainOrInjury } from './painMention';
import {
  type ChatPrompt,
  type FoundationFoodsPrompt,
  getChatMessagePromptContent,
  getFoundationFoodsPrompt,
} from './prompts';
import { prepareChatText, wrapUserContent } from './promptSanitizer';
import { contextCharsFor, providerPolicyFor } from './providerPolicy';
import { isTruncatedStop, type StopSignal } from './replyTruncation';
import type { MealSchemaDialect, StructuredDialect } from './structuredDialect';

export class AiCreditsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiCreditsError';
  }
}

export class GatewayRateLimitError extends AiCreditsError {
  constructor(message: string) {
    super(message);
    this.name = 'GatewayRateLimitError';
  }
}

export function isAiCreditsError(error: any): boolean {
  if (error instanceof AiCreditsError || hostedErrorKindOf(error) === 'budget') {
    return true;
  }

  const status = error?.status ?? error?.response?.status;
  const code = error?.error?.code ?? error?.code;
  const message = (error?.message ?? '').toLowerCase();
  if (status === 429 || status === 402) {
    return true;
  }

  // OpenRouter: a spent guardrail budget or key limit answers 403 with the limit's source.
  if (
    status === 403 &&
    String(error?.error?.metadata?.limit_source ?? '').startsWith('openrouter_')
  ) {
    return true;
  }

  if (code === 'insufficient_quota') {
    return true;
  }

  if (
    message.includes('quota') ||
    message.includes('insufficient_quota') ||
    message.includes('resource_exhausted') ||
    message.includes('billing') ||
    message.includes('credit balance')
  ) {
    return true;
  }

  return false;
}

const HOSTED_KINDS_REPORTED = new Set<HostedErrorKind>([
  'unavailable',
  'alreadyProcessed',
  'consentRequired',
]);

export function reportAiError(error: unknown, context: string): void {
  const hostedKind = hostedErrorKindOf(error);
  const sendToSentry =
    !isAiCreditsError(error) &&
    !isAiConnectionError(error) &&
    !isAiProviderOutage(error) &&
    (hostedKind === null || HOSTED_KINDS_REPORTED.has(hostedKind)) &&
    !(
      error instanceof AiInvalidKeyError ||
      error instanceof AiTimeoutError ||
      error instanceof AiCancelledError ||
      error instanceof OnDeviceUnavailableError
    );

  handleError(error, context, {
    sendToSentry,
    tags: sendToSentry ? aiErrorTags(error) : undefined,
  });
}

export type CoachAIProvider =
  'gemini' | 'openai' | 'claude' | 'on-device' | 'local' | 'gateway' | 'hosted';

type CoachAIConfigFields = {
  provider: CoachAIProvider;
  apiKey?: string;
  model: string;
  baseUrl?: string;
  headers?: readonly CustomHeader[];
  language?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  background?: boolean;
  hostedConsentVersion?: number;
  redactDump?: boolean;
  failover?: FailoverPlan;
};

type OnDeviceFields = {
  engine: OnDeviceEngine;
  vision: boolean;
  textModel?: boolean;
  voiceRouter?: boolean;
};

type NoOnDeviceFields = {
  engine?: undefined;
  vision?: undefined;
  textModel?: undefined;
  voiceRouter?: undefined;
};

export type CoachAIConfig =
  | (Omit<CoachAIConfigFields, 'provider'> & {
      provider: Exclude<CoachAIProvider, 'on-device'>;
      hostedGrantFailure?: undefined;
    } & NoOnDeviceFields)
  | (Omit<CoachAIConfigFields, 'provider'> & {
      provider: 'on-device';
      hostedGrantFailure?: undefined;
    } & OnDeviceFields)
  | (Omit<CoachAIConfigFields, 'provider' | 'apiKey' | 'baseUrl'> & {
      provider: 'hosted';
      hostedGrantFailure: PremiumActionFailure;
      apiKey?: undefined;
      baseUrl?: undefined;
    } & NoOnDeviceFields);

export type OnDeviceConfig = Extract<CoachAIConfig, { provider: 'on-device' }>;

export function isOnDeviceConfig(config: CoachAIConfig): config is OnDeviceConfig {
  return config.provider === 'on-device';
}

export async function thinkingLevelFor(config: CoachAIConfig): Promise<ThinkingLevel> {
  return effectiveThinkingLevel(await SettingsService.get(SETTINGS.thinkingLevel), config);
}

async function resolveEffort(config: CoachAIConfig, task: AiTask): Promise<AiEffort> {
  return effortFor(task, await thinkingLevelFor(config));
}

async function openAiReasoning(
  config: CoachAIConfig,
  effort: AiEffort
): Promise<{ reasoning_effort?: ReasoningEffortValue }> {
  const reasoning = await providerPolicyFor(config).reasoningEffort?.(effort);

  return reasoning ? { reasoning_effort: reasoning } : {};
}

async function buildOpenAIClient(config: CoachAIConfig): Promise<OpenAI> {
  const { default: OpenAI } = await import('openai');
  // OpenRouter answers browser CORS preflights, so no proxy is needed.
  const pinFetch: typeof fetch | undefined =
    config.provider === 'gateway' && MUSCLOG_GATEWAY_PROVIDER
      ? (url, init) =>
          fetch(
            url,
            init?.body === undefined
              ? init
              : {
                  ...init,
                  body: withGatewayProviderPin(
                    init.body,
                    MUSCLOG_GATEWAY_PROVIDER,
                    MUSCLOG_GATEWAY_MAX_TOKENS
                  ),
                }
          )
      : undefined;

  return new OpenAI({
    apiKey: config.apiKey ?? 'unused',
    baseURL: config.baseUrl,
    dangerouslyAllowBrowser: true,
    // Disable the SDK's own retries so withLlmRetry controls attempts.
    maxRetries: 0,
    fetch: pinFetch ?? customHeadersFetch(config.headers),
  });
}

export async function logLlmDebugEvent(params: {
  provider: CoachAIProvider;
  direction: 'request' | 'response';
  operation: string;
  payload: unknown;
  config?: CoachAIConfig;
  redact?: boolean;
}): Promise<void> {
  try {
    await DebugDumpService.logJsonEvent({
      provider: params.provider,
      direction: params.direction,
      operation: params.operation,
      payload: params.redact || params.config?.redactDump ? { redacted: true } : params.payload,
      secrets: [
        ...(params.config?.apiKey ? [params.config.apiKey] : []),
        ...(params.config?.headers ?? []).map(({ value }) => value),
      ],
    });
  } catch (error) {
    console.warn('[coachAI] Failed to write debug dump:', error);
  }
}

export type ChatHistoryEntry = HistoryTurn;

export type CoachResponse = {
  msg4User: string;
  sumMsg?: string;
  sumUserMsg?: string;
  rememberMe?: string;
  providerFailed?: true;
  contextReport?: CoachContextReport;
};

export type CoachStream = {
  onText: (textSoFar: string) => void;
  onPhase?: (phase: 'reviewing') => void;
};

type StreamSink = {
  onDelta: (delta: string) => void;
  reset: () => void;
  hasEmitted: () => boolean;
  raw: () => string;
};

function createStreamSink(stream: CoachStream, mode: 'plain' | 'coachJson'): StreamSink {
  let raw = '';
  let shown = '';
  let emitted = false;

  return {
    onDelta: (delta) => {
      raw += delta;
      const cleaned = stripStreamingTemplateTokens(raw);
      const visible =
        mode === 'plain' ? cleaned : streamableReplyText(readJsonStringField(cleaned, 'msg4User'));
      if (!visible || visible === shown) {
        return;
      }

      shown = visible;
      emitted = true;
      stream.onText(visible);
    },
    reset: () => {
      raw = '';
      shown = '';
    },
    hasEmitted: () => emitted,
    raw: () => raw,
  };
}

type ClaudeParams = Anthropic.MessageCreateParamsNonStreaming;

async function buildClaudeParams(
  { CLAUDE_MAX_TOKENS, claudeEffort }: typeof import('./claude'),
  config: CoachAIConfig,
  system: string,
  messages: Anthropic.MessageParam[],
  options: { task: AiTask; schema?: object; cache?: boolean }
): Promise<ClaudeParams> {
  return {
    model: config.model,
    ...(options.cache ? { cache_control: { type: 'ephemeral' as const } } : {}),
    max_tokens: CLAUDE_MAX_TOKENS,
    system,
    messages,
    output_config: {
      effort: claudeEffort(await resolveEffort(config, options.task)),
      ...(options.schema
        ? { format: { type: 'json_schema', schema: makeSchemaStrict(options.schema) } }
        : {}),
    },
  };
}

type CompletionRequest = {
  operation: string;
  system: string;
  turns: readonly ChatHistoryEntry[];
  userMessage: string;
  images?: readonly MealImage[];
  task: AiTask;
  schema?: { name: string; body: object };
  sink?: StreamSink | null;
  chat?: boolean;
  temperature?: number;
  redactDump?: boolean;
};

type Completion = {
  text: string;
  stop?: StopSignal;
  value?: unknown;
};

type Sent<C extends Completion> = C & { usage: LlmUsage | null };

type PreparedCall<C extends Completion = Completion> = {
  payload: unknown;
  once: LlmRequest<Sent<C>>;
  stream: (sink: StreamSink) => LlmRequest<Sent<C>>;
  unmanaged?: boolean;
};

type RoleMessage = { role: 'user' | 'assistant'; content: string };

function toRoleMessage(entry: ChatHistoryEntry): RoleMessage {
  return { role: entry.role === 'coach' ? 'assistant' : 'user', content: entry.content };
}

async function prepareGeminiCall(
  config: CoachAIConfig,
  request: CompletionRequest
): Promise<PreparedCall> {
  const { buildGeminiGenerationConfig, configureBasicGenAI, extractGeminiText } =
    await import('./gemini');
  const { system, schema } = request;
  const systemParts: Part[] = [{ text: system }];
  const genModel = await configureBasicGenAI(
    {
      apiKey: config.apiKey,
      model: config.model,
      generationConfig: buildGeminiGenerationConfig(config.model, {
        effort: await resolveEffort(config, request.task),
        ...(schema ? { responseSchema: schema.body } : { json: false }),
      }),
    },
    systemParts
  );
  const contents = buildGeminiContents(request.turns, request.userMessage, request.images);

  return {
    payload: { model: config.model, contents, systemPrompt: system, schema: schema?.body },
    once: async (signal) => {
      const result = await genModel.generateContent({ contents, abortSignal: signal });
      const { text, finishReason, blockReason, thoughtOnly } = extractGeminiText(result);
      if (!text.trim()) {
        console.warn(
          `[coachAI] Gemini returned no answer text (finishReason=${finishReason ?? 'none'}, blockReason=${blockReason ?? 'none'}, thoughtOnly=${thoughtOnly})`
        );
      }

      return {
        text,
        stop: { source: 'gemini', reason: finishReason },
        usage: extractLlmUsage(result),
      };
    },
    stream: (sink) => async (signal, touch) => {
      let usage: LlmUsage | null = null;
      const chunks = await genModel.generateContentStream({ contents, abortSignal: signal });
      for await (const chunk of chunks) {
        touch();
        usage = mergeLlmUsage(usage, extractLlmUsage(chunk));
        const { text: delta } = extractGeminiText(chunk);
        if (delta) {
          sink.onDelta(delta);
        }
      }

      return { text: sink.raw(), usage };
    },
  };
}

async function prepareOpenAiCall(
  config: CoachAIConfig,
  request: CompletionRequest
): Promise<PreparedCall> {
  const { schema } = request;
  const client = await buildOpenAIClient(config);
  const images = request.images ?? [];
  const payload: OpenAI.Chat.ChatCompletionCreateParamsNonStreaming = {
    model: config.model,
    messages: [
      { role: 'system', content: request.system },
      ...normalizeHistory(request.turns).map(toRoleMessage),
      {
        role: 'user',
        content:
          images.length > 0
            ? [
                { type: 'text', text: request.userMessage },
                ...images.map((image) => ({
                  type: 'image_url' as const,
                  image_url: { url: `data:${image.mimeType};base64,${image.base64}` },
                })),
              ]
            : request.userMessage,
      },
    ],
    ...(request.chat ? providerPolicyFor(config).chatSampling : {}),
    ...(await openAiReasoning(config, await resolveEffort(config, request.task))),
    ...(schema
      ? {
          response_format: {
            type: 'json_schema' as const,
            json_schema: { name: schema.name, strict: true, schema: makeSchemaStrict(schema.body) },
          },
        }
      : {}),
  };

  return {
    payload,
    once: async (_signal, _touch, options) => {
      const completion = await client.chat.completions.create(payload, options);
      const choice = completion.choices[0];

      return {
        text: choice?.message?.content ?? '',
        stop: { source: 'openai', reason: choice?.finish_reason },
        usage: extractLlmUsage(completion),
      };
    },
    stream: (sink) => async (_signal, touch, options) => {
      let usage: LlmUsage | null = null;
      const chunks = await client.chat.completions.create({ ...payload, stream: true }, options);
      for await (const chunk of chunks) {
        touch();
        usage = mergeLlmUsage(usage, extractLlmUsage(chunk));
        const delta = chunk.choices[0]?.delta?.content;
        if (delta) {
          sink.onDelta(delta);
        }
      }

      return { text: sink.raw(), usage };
    },
  };
}

async function prepareClaudeCall(
  config: CoachAIConfig,
  request: CompletionRequest
): Promise<PreparedCall> {
  // Load the adapter so Metro keeps its CommonJS resolution for the Anthropic SDK.
  const claude = await import('./claude');
  const {
    buildClaudeClient,
    buildClaudeMessages,
    extractClaudeText,
    CLAUDE_STREAM_MAX_TOKENS,
    claudeStreamDelta,
  } = claude;
  const client = buildClaudeClient(config.apiKey, 0);
  const images = request.images ?? [];
  const params = await buildClaudeParams(
    claude,
    config,
    request.system,
    buildClaudeMessages(
      [...request.turns],
      images.length > 0
        ? [
            ...images.map((image) => ({
              type: 'image' as const,
              source: {
                type: 'base64' as const,
                media_type: claudeImageType(image.mimeType),
                data: image.base64,
              },
            })),
            { type: 'text' as const, text: request.userMessage },
          ]
        : request.userMessage
    ),
    { task: request.task, schema: request.schema?.body, cache: request.chat }
  );

  return {
    payload: params,
    once: async (signal) => {
      const message = await client.messages.create(params, { signal });
      const { text, stopReason } = extractClaudeText(message);

      return {
        text,
        stop: { source: 'claude', reason: stopReason },
        usage: extractLlmUsage(message),
      };
    },
    stream: (sink) => async (signal, touch) => {
      const events = client.messages.stream(
        { ...params, max_tokens: CLAUDE_STREAM_MAX_TOKENS },
        { signal }
      );
      for await (const event of events) {
        touch();
        const delta = claudeStreamDelta(event);
        if (delta) {
          sink.onDelta(delta);
        }
      }

      return { text: sink.raw(), usage: await finalClaudeUsage(events) };
    },
  };
}

function prepareOnDeviceCall(config: OnDeviceConfig, request: CompletionRequest): PreparedCall {
  const { system, schema, temperature } = request;
  const messages: RoleMessage[] = [
    ...request.turns.map(toRoleMessage),
    { role: 'user', content: request.userMessage },
  ];
  const payload = {
    systemPrompt: system,
    messages,
    ...(schema ? { schema: schema.body } : {}),
  };

  if (config.engine === 'gguf') {
    const photo = request.images?.[0];

    return {
      payload,
      once: async (signal, touch) => {
        let usage: LlmUsage | null = null;
        const onUsage = (next: LlmUsage) => {
          usage = next;
        };

        const text = schema
          ? await sendLocalStructuredRaw(messages, system, schema.body, {
              signal,
              onDelta: () => touch(),
              onUsage,
              ...(photo ? { image: `data:${photo.mimeType};base64,${photo.base64}` } : {}),
              ...(temperature === undefined ? {} : { temperature }),
            })
          : await sendLocalMessage(messages, system, signal, onUsage);

        return { text, usage };
      },
      stream: (sink) => async (signal, touch) => {
        let usage: LlmUsage | null = null;
        const streamed = await streamLocalMessage(
          messages,
          system,
          (delta) => {
            touch();
            sink.onDelta(delta);
          },
          signal,
          (next) => {
            usage = next;
          }
        );

        return { text: streamed || sink.raw(), usage };
      },
    };
  }

  return {
    payload,
    unmanaged: true,
    once: async () => {
      if (schema) {
        const value = await sendOnDeviceStructured<unknown>(messages, system, schema.body);

        return { text: '', value: value ?? undefined, usage: null };
      }

      const text = await sendOnDeviceMessage(messages, system);

      return { text: text ?? '', usage: null };
    },
    stream: (sink) => async () => {
      const text = await streamOnDeviceMessage(messages, system, sink.onDelta, config.signal);

      return { text: text ?? '', usage: null };
    },
  };
}

async function runPrepared<C extends Completion>(
  config: CoachAIConfig,
  call: PreparedCall<C>,
  { operation, sink, redactDump }: Pick<CompletionRequest, 'operation' | 'sink' | 'redactDump'>
) {
  const dump = (direction: 'request' | 'response', payload: unknown) =>
    logLlmDebugEvent({
      provider: config.provider,
      direction,
      operation,
      payload,
      config,
      redact: redactDump,
    });
  await dump('request', call.payload);

  const attempt: LlmRequest<Sent<C>> = sink
    ? (signal, touch, options) => {
        sink.reset();

        return call.stream(sink)(signal, touch, options);
      }
    : call.once;
  const signal = config.signal ?? new AbortController().signal;
  let sent: Sent<C>;
  try {
    sent = call.unmanaged
      ? await attempt(signal, () => {}, { signal })
      : await withLlmRetry(
          operation,
          config,
          attempt,
          sink ? { hasStreamed: sink.hasEmitted } : undefined
        );
  } catch (error) {
    recordProviderFailure(config, error, sink?.hasEmitted() ?? false);
    throw error;
  }

  const { usage, ...completion } = sent;

  noteUsage(config, operation, usage);
  await dump('response', completion);

  return completion;
}

async function complete(config: CoachAIConfig, request: CompletionRequest): Promise<Completion> {
  let call: PreparedCall;
  if (isOnDeviceConfig(config)) {
    call = prepareOnDeviceCall(config, request);
  } else if (config.provider === 'gemini') {
    call = await prepareGeminiCall(config, request);
  } else if (config.provider === 'claude') {
    call = await prepareClaudeCall(config, request);
  } else {
    call = await prepareOpenAiCall(config, request);
  }

  return runPrepared(config, call, request);
}

export type WorkoutPlan = {
  title: string;
  description?: string;
  recurringOnWeekDay: string;
  exercises: {
    exerciseId: string;
    reps: number;
    sets: number;
    oneRepMaxPercentage: number;
  }[];
};

export type GenerateWorkoutPlanResponse = {
  planTitle: string;
  workoutPlan: WorkoutPlan[];
  description: string;
};

export type CalculateVolumeResponse = {
  messageToUser: string;
  workoutVolume: {
    exerciseId: number;
    sets: {
      setId: number;
      reps: number;
      weight: number;
    }[];
  }[];
};

export type MacroEstimate = {
  name: string;
  kcal: number;
  carbs: number;
  fat: number;
  protein: number;
  fiber: number;
  saturatedFat?: number;
  sugar?: number;
  sodiumMg?: number;
  grams: number;
  barcode?: string;
  foodId?: string;
};

export type ParsedWorkout = {
  title: string;
  date: string;
  duration?: number;
  description?: string;
  exercises: {
    name: string;
    muscleGroup?: string;
    type?: string;
    sets: {
      reps: number;
      weight: number;
      weightUnit?: 'kg' | 'lbs' | 'none';
    }[];
  }[];
};

export type TrackMealIngredient = {
  volume?: VolumeEntry;
  name: string;
  kcal: number;
  carbs: number;
  fat: number;
  protein: number;
  fiber?: number;
  grams: number;
  microsPer100g?: MicrosData;
  foodId?: string;
  mealId?: string;
  item?: TrackMealItem;
};

export type TrackMealItem = { index: number; name: string; said: boolean };

export type TrackedMeal = {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  mealName?: string;
  ingredients: TrackMealIngredient[];
};

export type TrackMealResponse = {
  meals: TrackedMeal[];
};

export type RecipeIngredient = {
  name: string;
  englishName?: string;
  grams: number;
  foodId?: string;
};

export type RecipeTrackedMeal = {
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  mealName: string;
  ingredients: RecipeIngredient[];
};

export type RecipeExtractionResponse = {
  meals: RecipeTrackedMeal[];
};

export type MissingIngredientMacrosResponse = {
  ingredients: TrackMealIngredient[];
};

export type GenerateMealPlanResponse = {
  meals: {
    day: number;
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
    name: string;
    description: string;
    ingredients: TrackMealIngredient[];
  }[];
  description: string;
};

export type NutritionEntry = {
  productTitle: string;
  calories: number;
  carbs: number;
  fat: number;
  protein: number;
  mealType: number;
  fiber?: number;
  sodium?: number;
  sugar?: number;
};

const baseSchemaProperties = {
  msg4User: {
    type: 'string',
    description: 'The full response to display to the user in the chat.',
  },
};

const rememberMeProperty = {
  remember_me: {
    type: 'string',
    description:
      'A short neutral fact worth keeping about the user for months (an injury, a preference, equipment, a schedule, a goal). An empty string when there is nothing.',
  },
};

const CHAT_PROPERTY_ORDER = ['msg4User', 'remember_me'];

function buildResponseSchema() {
  return {
    type: 'object',
    properties: { ...baseSchemaProperties, ...rememberMeProperty },
    required: ['msg4User', 'remember_me'],
  };
}

export function normalizeHistory(history: readonly ChatHistoryEntry[]): ChatHistoryEntry[] {
  const result: ChatHistoryEntry[] = [];
  for (const entry of history) {
    const prev = result[result.length - 1];
    if (prev && prev.role === entry.role) {
      prev.content = prev.content + '\n' + entry.content;
    } else {
      result.push({ ...entry });
    }
  }

  return result;
}

export function truncateHistoryByBudget(
  history: ChatHistoryEntry[],
  maxChars: number
): ChatHistoryEntry[] {
  let currentChars = 0;
  const truncated: ChatHistoryEntry[] = [];

  for (let i = history.length - 1; i >= 0; i--) {
    const msgLength = history[i].content.length;
    if (currentChars + msgLength > maxChars && truncated.length > 0) {
      break;
    }

    truncated.unshift({ ...history[i] });
    currentChars += msgLength;
  }

  return truncated;
}

function parseCoachResponse(raw: string): CoachResponse {
  const parsed = parseStructuredJson<Record<string, unknown>>(raw);
  const fields =
    parsed.kind === 'ok' && typeof parsed.value === 'object' ? (parsed.value ?? {}) : {};
  const text = (field: string): string | undefined =>
    typeof fields[field] === 'string' ? (fields[field] as string) : undefined;

  const stripped = stripTemplateTokens(raw);
  const readable = readJsonStringField(stripped, 'msg4User');

  return {
    msg4User: stripLeadingTimeTags(
      text('msg4User') ?? (readable.trim() ? readable : stripped || raw)
    ),
    sumMsg: text('sumMsg'),
    sumUserMsg: text('sumUserMsg'),
    rememberMe: text('remember_me'),
  };
}

function latestChatTurns(history: ChatHistoryEntry[], config: CoachAIConfig): ChatHistoryEntry[] {
  const max = providerPolicyFor(config).maxChatHistoryTurns;

  return max === undefined ? history : history.slice(-max);
}

function buildGeminiContents(
  history: readonly ChatHistoryEntry[],
  userMessage: string,
  images: readonly MealImage[] = []
): Content[] {
  const normalized = normalizeHistory(history);
  const historyContents: Content[] = normalized.map((entry) => ({
    parts: [{ text: entry.content } as Part],
    role: entry.role === 'coach' ? 'model' : 'user',
  }));

  return [
    ...historyContents,
    {
      parts: [
        { text: userMessage } as Part,
        ...images.map(
          (image) => ({ inlineData: { data: image.base64, mimeType: image.mimeType } }) as Part
        ),
      ],
      role: 'user',
    },
  ];
}

function makeSchemaStrict(schema: any): any {
  if (typeof schema !== 'object' || schema === null) {
    return schema;
  }

  if (schema.type === 'object') {
    const properties = schema.properties ? { ...schema.properties } : {};
    Object.keys(properties).forEach((key) => {
      properties[key] = makeSchemaStrict(properties[key]);
    });

    return {
      ...schema,
      properties,
      additionalProperties: false,
    };
  }

  if (schema.type === 'array' && schema.items) {
    return {
      ...schema,
      items: makeSchemaStrict(schema.items),
    };
  }

  return schema;
}

function routedChatContext(
  config: CoachAIConfig,
  routing: {
    message: string;
    history: readonly ChatHistoryEntry[];
    context?: 'nutrition' | 'exercise' | 'general';
    fixedPromptChars: number;
    skipLabels?: readonly CoachDataLabel[];
  }
): ReturnType<typeof loadRoutedCoachContext> {
  return loadRoutedCoachContext({
    message: routing.message,
    conversation: routing.context ?? 'general',
    previousUserMessage: routing.history.findLast((turn) => turn.role === 'user')?.content ?? null,
    language: config.language ?? DEFAULT_LANG,
    budgetChars: dataBudgetChars({
      contextChars: contextCharsFor(config),
      systemPromptChars: routing.fixedPromptChars,
    }),
    skipLabels: routing.skipLabels,
    leavesDevice: !isOnDeviceConfig(config),
  });
}

async function chatSystemPrompt(
  config: CoachAIConfig,
  history: ChatHistoryEntry[],
  routing: { message: string; history: readonly ChatHistoryEntry[] },
  context?: 'nutrition' | 'exercise' | 'general'
): Promise<ChatPrompt> {
  return getChatMessagePromptContent(config.language, undefined, context, config.provider, {
    excludeWorkoutLogIds: history.flatMap((entry) =>
      entry.workoutLogId ? [entry.workoutLogId] : []
    ),
    routed: await routedChatContext(config, {
      ...routing,
      context,
      fixedPromptChars: coachRules.budget.cloudFixedPromptChars,
      skipLabels: ['recent_training'],
    }),
  });
}

async function finalClaudeUsage(events: {
  finalMessage?: () => Promise<unknown>;
}): Promise<LlmUsage | null> {
  try {
    return extractLlmUsage(await events.finalMessage?.());
  } catch {
    return null;
  }
}

function noteUsage(config: CoachAIConfig, operation: string, usage: LlmUsage | null): void {
  if (usage) {
    recordLlmUsage({ operation, provider: config.provider, usage });
  }
}

async function sendViaCloud(
  config: CoachAIConfig,
  systemPrompt: string,
  turns: ChatHistoryEntry[],
  userMessage: string,
  stream?: CoachStream
): Promise<CoachResponse> {
  const body = buildResponseSchema();
  const reply = await complete(config, {
    operation: 'sendCoachMessage',
    system: systemPrompt,
    turns,
    userMessage,
    task: 'chat',
    schema: {
      name: 'coach_response',
      body:
        config.provider === 'gemini' ? { ...body, propertyOrdering: CHAT_PROPERTY_ORDER } : body,
    },
    sink: stream ? createStreamSink(stream, 'coachJson') : null,
    chat: true,
  });

  return parseCoachResponse(reply.text);
}

const COPY_GATE_WORDS = 12;

async function runOnDeviceChatReply(
  config: OnDeviceConfig,
  systemPrompt: string,
  history: readonly ChatHistoryEntry[],
  userMessage: string,
  sink: StreamSink | null
): Promise<string> {
  const ask = async (
    asking: OnDeviceConfig,
    operation: string,
    turns: readonly ChatHistoryEntry[],
    message: string,
    to: StreamSink | null
  ): Promise<string> =>
    (
      await complete(asking, {
        operation,
        system: systemPrompt,
        turns,
        userMessage: message,
        task: 'chat',
        sink: to,
      })
    ).text;

  const earlierReplies = history.filter((e) => e.role === 'coach').map((e) => e.content);
  if (!providerPolicyFor(config).regeneratesCopiedChatReply || earlierReplies.length === 0) {
    return ask(config, 'sendCoachMessage', history, userMessage, sink);
  }

  const stop = new AbortController();
  const stopWithPerson = () => stop.abort();
  if (config.signal?.aborted) {
    stop.abort();
  } else {
    config.signal?.addEventListener('abort', stopWithPerson);
  }

  let copied = false;
  const gate = createCopyGate({
    earlierReplies,
    windowWords: COPY_GATE_WORDS,
    clean: stripStreamingTemplateTokens,
    release: (delta) => sink?.onDelta(delta),
    onCopied: () => {
      copied = true;
      stop.abort();
    },
  });
  const gatedSink: StreamSink | null = sink && {
    onDelta: gate.push,
    reset: () => {
      sink.reset();
      gate.reset();
      copied = false;
    },
    hasEmitted: sink.hasEmitted,
    raw: sink.raw,
  };

  let first: string | null = null;
  try {
    first = await ask(
      { ...config, signal: stop.signal },
      'sendCoachMessage',
      history,
      userMessage,
      gatedSink
    );
    if (gatedSink) {
      gate.finish();
    } else {
      copied = isCopiedReply(stripTemplateTokens(first), earlierReplies);
    }
  } catch (error) {
    if (!(error instanceof AiCancelledError) || !copied || config.signal?.aborted) {
      throw error;
    }
  } finally {
    config.signal?.removeEventListener('abort', stopWithPerson);
  }

  if (!copied && first !== null) {
    return first;
  }

  const [own] = normalizeHistory([
    ...history.filter((e) => e.role !== 'coach'),
    { role: 'user', content: userMessage },
  ]);

  return ask(config, 'sendCoachMessage:withoutCopiedReply', [], own.content, sink);
}

async function sendViaOnDevice(
  config: OnDeviceConfig,
  systemPrompt: string,
  turns: ChatHistoryEntry[],
  userMessage: string,
  stream?: CoachStream
): Promise<CoachResponse> {
  const raw = stripTemplateTokens(
    await runOnDeviceChatReply(
      config,
      systemPrompt,
      normalizeHistory(turns),
      userMessage,
      stream ? createStreamSink(stream, 'plain') : null
    )
  );

  return { msg4User: raw, sumMsg: raw.slice(0, 120) };
}

export type FollowUp = {
  answer?: string;
  instruction: string;
};

export function followUpOf<R extends { history: ChatHistoryEntry[]; userMessage: string }>(
  request: R,
  followUp: FollowUp
): R {
  if (followUp.answer === undefined) {
    return { ...request, userMessage: `${request.userMessage}\n\n${followUp.instruction}` };
  }

  return {
    ...request,
    history: [
      ...request.history,
      { role: 'user', content: request.userMessage },
      { role: 'coach', content: followUp.answer },
    ],
    userMessage: followUp.instruction,
  };
}

function withLanguageNote(systemPrompt: string, config: CoachAIConfig): string {
  return `${systemPrompt}\n\nRespond in the following language/locale: ${config.language ?? DEFAULT_LANG}.`;
}

async function requestPlainText(
  config: CoachAIConfig,
  operation: string,
  systemPrompt: string,
  recentConversation: ChatHistoryEntry[],
  sanitizedFinalUserMessage: string,
  stream: CoachStream | undefined,
  task: AiTask
): Promise<string> {
  const turns = isOnDeviceConfig(config)
    ? normalizeHistory(
        truncateHistoryByBudget(
          recentConversation,
          contextCharsFor(config) - sanitizedFinalUserMessage.length
        )
      )
    : recentConversation;

  return (
    await complete(config, {
      operation,
      system: systemPrompt,
      turns,
      userMessage: sanitizedFinalUserMessage,
      task,
      sink: stream ? createStreamSink(stream, 'plain') : null,
    })
  ).text;
}

export function schemaOfFunction(fns: readonly { parameters?: unknown }[]): object {
  const parameters = fns[0]?.parameters;
  if (typeof parameters !== 'object' || parameters === null) {
    return { type: 'object', properties: {}, required: [] };
  }

  const { type, properties, required } = parameters as {
    type?: unknown;
    properties?: unknown;
    required?: unknown;
  };

  return {
    type: typeof type === 'string' ? type : 'object',
    properties: typeof properties === 'object' && properties !== null ? properties : {},
    required: Array.isArray(required) ? required : [],
  };
}

export type StructuredRequest = {
  operation: string;
  schemaName: string;
  systemPrompt: string;
  history: ChatHistoryEntry[];
  userMessage: string;

  images?: readonly MealImage[];
  buildSchema: (dialect: StructuredDialect) => object;
  task?: AiTask;
  temperature?: number;
  redactDump?: boolean;
};

export async function repairStructuredWithModel<T>(
  config: CoachAIConfig,
  operation: string,
  broken: string,
  schema: object,
  options: Pick<StructuredRequest, 'redactDump'> = {}
): Promise<StructuredResult<T> | null> {
  if (!broken.trim() || broken.length > MAX_JSON_REPAIR_INPUT_CHARS) {
    return null;
  }

  const repairOperation = `${operation}.repair`;
  try {
    const repaired = await requestStructuredOnce<T>(
      config,
      {
        operation: repairOperation,
        schemaName: 'repair',
        systemPrompt: jsonRepairPrompt(schema),
        history: [],
        userMessage: jsonRepairMessage(broken),
        buildSchema: () => schema,
        ...options,
      },
      schema
    );

    return checkStructuredShape(repaired, schema, repairOperation);
  } catch (error) {
    if (error instanceof AiCancelledError) {
      throw error;
    }

    reportAiError(error, 'coachAI.repairStructured');

    return null;
  }
}

async function reviveLocalStructured<T>(
  config: CoachAIConfig,
  { operation, redactDump }: Pick<StructuredRequest, 'operation' | 'redactDump'>,
  result: StructuredResult<T>,
  schema: object
): Promise<StructuredResult<T>> {
  const policy = providerPolicyFor(config);
  if (policy.structuredReplies !== 'repaired') {
    return result;
  }

  const checked = checkStructuredShape(result, schema, operation);
  if (checked.kind === 'ok') {
    return checked;
  }

  const repaired = await repairStructuredWithModel<T>(config, operation, checked.raw, schema, {
    redactDump,
  });
  const telemetry = { provider: config.provider, operation: operationFamily(operation) };
  if (repaired?.kind === 'ok') {
    reportAiEvent('ai-structured-reply-repaired', telemetry);

    return repaired;
  }

  reportAiEvent('ai-structured-reply-unusable', telemetry);

  return policy.keepsPartialStructuredReply && result.kind === 'ok' ? result : checked;
}

function operationFamily(operation: string): string {
  return operation.split('.')[0];
}

function structuredDialect(config: CoachAIConfig): StructuredDialect {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (config.provider) {
    case 'on-device':
      return config.engine === 'gguf' ? 'gguf' : 'on-device';
    case 'gemini':
    case 'claude':
      return config.provider;
    default:
      return 'openai';
  }
}

export function mealSchemaDialect(config: CoachAIConfig): MealSchemaDialect {
  return config.provider === 'local' ? 'optional' : structuredDialect(config);
}

export async function requestStructured<T = unknown>(
  config: CoachAIConfig,
  request: StructuredRequest
): Promise<StructuredResult<T>> {
  const schema = request.buildSchema(structuredDialect(config));
  const result = await requestStructuredOnce<T>(config, request, schema);

  return reviveLocalStructured(config, request, result, schema);
}

function reportTruncatedReply(
  config: Pick<CoachAIConfig, 'provider'>,
  operation: string,
  stop: StopSignal
): void {
  reportAiEvent('ai-structured-reply-truncated', {
    provider: config.provider,
    operation,
    finishReason: stop.reason ?? 'unknown',
  });
}

function readStructuredReply<T>(
  config: CoachAIConfig,
  operation: string,
  { text, stop, value }: Completion
): StructuredResult<T> {
  if (value !== undefined) {
    return { kind: 'ok', value: value as T };
  }

  if (stop && isTruncatedStop(stop) && providerPolicyFor(config).structuredReplies === 'enforced') {
    reportTruncatedReply(config, operation, stop);

    return {
      kind: 'malformed',
      raw: '',
      reason: 'truncated',
      finishReason: stop.reason ?? undefined,
    };
  }

  return parseStructuredJson<T>(text);
}

export async function requestStructuredOnce<T = unknown>(
  config: CoachAIConfig,
  request: StructuredRequest,
  schema: object
): Promise<StructuredResult<T>> {
  const { operation, schemaName, systemPrompt, history, userMessage } = request;
  const reply = await complete(config, {
    operation,
    system: systemPrompt,
    turns: history,
    userMessage,
    images: request.images,
    task: request.task ?? 'extraction',
    schema: { name: schemaName, body: schema },
    temperature: request.temperature,
    redactDump: request.redactDump,
  });

  return readStructuredReply<T>(config, operation, reply);
}

export type NativeToolCallRequest = {
  operation: string;
  messages: LocalChatMessage[];
  tools: LocalToolDefinition[];
  redactDump?: boolean;
};

export type NativeToolCallReply = { text: string; toolCalls: LocalToolCall[] };

export async function requestNativeToolCall(
  config: CoachAIConfig,
  request: NativeToolCallRequest
): Promise<NativeToolCallReply> {
  if (!isOnDeviceConfig(config) || config.engine !== 'gguf') {
    throw new Error(`[coachAI] ${request.operation}: ${config.provider} has no native tool calls`);
  }

  const { operation, messages, tools, redactDump } = request;
  const once: LlmRequest<Sent<NativeToolCallReply>> = async (signal, touch) => {
    let usage: LlmUsage | null = null;
    const reply = await sendLocalToolCall(messages, tools, {
      signal,
      onDelta: () => touch(),
      onUsage: (next) => {
        usage = next;
      },
    });

    return { ...reply, usage };
  };

  const { text, toolCalls } = await runPrepared(
    config,
    {
      payload: { messages, tools },
      once,
      stream: () => once,
    },
    { operation, redactDump }
  );

  return { text, toolCalls };
}

export type StructuredJob = {
  systemPrompt: string;
  schema: object;
  schemaName?: string;
  task?: AiTask;
  followUp?: FollowUp;
};

export async function generateStructured<T>(
  config: CoachAIConfig,
  {
    systemPrompt,
    userMessage,
    schema,
    schemaName = 'response',
    task = 'extraction',
    followUp,
  }: StructuredJob & { userMessage: string }
): Promise<T | null> {
  const lang = config.language ?? DEFAULT_LANG;

  try {
    const original: StructuredRequest = {
      operation: 'generateStructured',
      task,
      schemaName,
      systemPrompt: `${systemPrompt}\n\nRespond in the following language/locale: ${lang}. All user-facing content in the structured output (e.g. titles, descriptions) must be in this language.`,
      history: [],
      userMessage,
      buildSchema: () => schema,
    };
    const result = await requestStructured<T>(
      config,
      followUp ? followUpOf(original, followUp) : original
    );

    return result.kind === 'ok' ? result.value : null;
  } catch (error) {
    if (
      !providerPolicyFor(config).structuredFailureIsNoAnswer ||
      error instanceof OnDeviceUnavailableError ||
      error instanceof AiCancelledError
    ) {
      throw error;
    }

    reportAiError(error, `coachAI.generateStructured[${schemaName}]`);
    return null;
  }
}

type ClaudeImageType = Anthropic.Base64ImageSource['media_type'];

const CLAUDE_IMAGE_TYPES: readonly ClaudeImageType[] = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
];

function claudeImageType(mimeType: string): ClaudeImageType {
  return CLAUDE_IMAGE_TYPES.find((type) => type === mimeType) ?? 'image/jpeg';
}

function prepareOwnKeyImageLazily(
  base64: string,
  mimeType: string,
  count?: number
): Promise<{ base64: string; mimeType: string }> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { prepareOwnKeyImage }: typeof import('@/utils/aiImage') = require('@/utils/aiImage');

  return prepareOwnKeyImage(base64, mimeType, count);
}

export async function prepareMealImages(
  config: CoachAIConfig,
  images: readonly MealImage[]
): Promise<MealImage[]> {
  const prepareImage = providerPolicyFor(config).prepareImage ?? prepareOwnKeyImageLazily;
  const count = images.length;
  const prepared: MealImage[] = [];
  for (const image of images) {
    prepared.push(await prepareImage(image.base64, image.mimeType, count));
  }

  return prepared;
}

export async function generateWithImagesStructured<T>(
  config: CoachAIConfig,
  {
    systemPrompt,
    images: rawImages,
    schema,
    schemaName = 'response',
    userMessageSuffix,
    task = 'extraction',
    prepared,
    followUp,
  }: StructuredJob & {
    images: readonly MealImage[];
    userMessageSuffix?: string;
    prepared?: boolean;
  }
): Promise<T | null> {
  const images = prepared ? [...rawImages] : await prepareMealImages(config, rawImages);

  const sanitizedSuffix = userMessageSuffix?.trim()
    ? wrapUserContent(userMessageSuffix.trim())
    : '';
  const userMessage =
    (images.length > 1
      ? 'Analyze these images and return the structured data.'
      : 'Analyze this image and return the structured data.') +
    (sanitizedSuffix ? `\n\n${sanitizedSuffix}` : '');

  const original: StructuredRequest = {
    operation: 'generateWithImageStructured',
    task,
    schemaName,
    systemPrompt,
    history: [],
    userMessage,
    images,
    buildSchema: () => schema,
  };
  const result = await requestStructured<T>(
    config,
    followUp ? followUpOf(original, followUp) : original
  );

  return result.kind === 'ok' ? result.value : null;
}

export async function foundationFoodsFor(
  config: CoachAIConfig,
  style: 'estimate' | 'recipe'
): Promise<FoundationFoodsPrompt | null> {
  if (providerPolicyFor(config).omitsFoundationFoods) {
    return null;
  }

  return (await SettingsService.getSendFoundationFoodsToLlm())
    ? getFoundationFoodsPrompt(style)
    : null;
}

type ChatTransport = {
  history: ChatHistoryEntry[];
  message: string;
  cannedReply: string | null;
  systemPrompt: () => Promise<ChatPrompt>;
  historyBudget: (reservedChars: number) => number;
  send: (
    systemPrompt: string,
    turns: ChatHistoryEntry[],
    message: string,
    stream?: CoachStream
  ) => Promise<CoachResponse>;
};

function onDeviceChatTransport(
  config: OnDeviceConfig,
  history: ChatHistoryEntry[],
  message: string,
  context?: 'nutrition' | 'exercise' | 'general'
): ChatTransport {
  const painMentioned = mentionsPainOrInjury(message);

  return {
    history,
    message,
    cannedReply:
      painMentioned && providerPolicyFor(config).answersPainWithFixedReply
        ? i18n.t('coach.onDevicePainReply', { lng: config.language })
        : null,
    systemPrompt: async () =>
      getChatMessagePromptContent(config.language, undefined, context, 'on-device', {
        painMentioned,
        routed: await routedChatContext(config, {
          message,
          history,
          context,
          fixedPromptChars: coachRules.budget.fixedPromptChars,
        }),
      }),
    historyBudget: (reservedChars) => contextCharsFor(config) - reservedChars,
    send: (...request) => sendViaOnDevice(config, ...request),
  };
}

function cloudChatTransport(
  config: CoachAIConfig,
  history: ChatHistoryEntry[],
  message: string,
  context?: 'nutrition' | 'exercise' | 'general'
): ChatTransport {
  const tagged = tagTurnsWithTime(history, message, Date.now());

  return {
    history: tagged.history,
    message: tagged.userMessage,
    cannedReply: null,
    systemPrompt: () => chatSystemPrompt(config, tagged.history, { message, history }, context),
    historyBudget: () => contextCharsFor(config),
    send: (...request) => sendViaCloud(config, ...request),
  };
}

async function sendCoachMessageJob(
  config: CoachAIConfig,
  history: ChatHistoryEntry[],
  userMessage: string,
  context?: 'nutrition' | 'exercise' | 'general',
  stream?: CoachStream
): Promise<CoachResponse> {
  const text = prepareChatText(userMessage);
  const turns = withoutCopiedTimeTags(history);
  const transport = isOnDeviceConfig(config)
    ? onDeviceChatTransport(config, turns, text, context)
    : cloudChatTransport(config, turns, text, context);

  let shown = false;
  const target: CoachStream | undefined = stream && {
    ...stream,
    onText: (textSoFar) => {
      if (textSoFar) {
        shown = true;
      }

      stream.onText(textSoFar);
    },
  };

  try {
    const { cannedReply } = transport;
    if (cannedReply !== null) {
      await logLlmDebugEvent({
        provider: config.provider,
        direction: 'response',
        operation: 'sendCoachMessage:painFixedReply',
        payload: { text: cannedReply },
        config,
      });

      return { msg4User: cannedReply, sumMsg: cannedReply.slice(0, 120) };
    }

    const prompt = await transport.systemPrompt();
    const systemPrompt = prompt.text;
    const contextReport: CoachContextReport = {
      sources: mergeCoachContextSources(
        prompt.sources,
        transport.history.length > 0 ? [{ kind: 'conversation' }] : []
      ),
      onDevice: isOnDeviceConfig(config),
    };

    const dispatch = (
      message: string,
      to?: CoachStream,
      exchange: ChatHistoryEntry[] = []
    ): Promise<CoachResponse> => {
      const reserved =
        message.length + exchange.reduce((sum, turn) => sum + turn.content.length, 0);
      const turns = [
        ...truncateHistoryByBudget(
          latestChatTurns(transport.history, config),
          transport.historyBudget(reserved)
        ),
        ...exchange,
      ];

      return transport.send(systemPrompt, turns, message, to);
    };

    const level = await thinkingLevelFor(config);

    const reply =
      !THINKING_PIPELINE[level].chatReview || providerPolicyFor(config).skipsChatReview
        ? await dispatch(transport.message, target)
        : await draftAndReviewCoachReply(config, transport.message, dispatch, target);

    return { ...reply, contextReport };
  } catch (error) {
    return failedCoachReply(error, config, shown);
  }
}

export const sendCoachMessage = withFailover(sendCoachMessageJob, {
  isFailure: (reply) => reply.providerFailed === true,
});

async function failedCoachReply(
  error: unknown,
  config: CoachAIConfig,
  shown: boolean
): Promise<CoachResponse> {
  if (error instanceof AiCancelledError || shown) {
    throw error;
  }

  rethrowUserFacingAiError(error);

  await logLlmDebugEvent({
    provider: config.provider,
    direction: 'response',
    operation: 'sendCoachMessage',
    payload: { error },
    config,
  });
  console.error('[coachAI] sendCoachMessage error:', error);

  reportAiError(error, 'coachAI.sendCoachMessage');

  if (isAiCreditsError(error)) {
    throw config.provider === 'gateway'
      ? new GatewayRateLimitError(i18n.t('errors.gatewayDailyLimitError'))
      : new AiCreditsError(i18n.t('errors.aiCreditsError'));
  }

  return {
    msg4User: i18n.t('errors.aiProcessingError'),
    sumMsg: i18n.t('errors.aiProcessingErrorTitle'),
    providerFailed: true,
  };
}

async function draftAndReviewCoachReply(
  config: CoachAIConfig,
  message: string,
  dispatch: (
    message: string,
    target?: CoachStream,
    exchange?: ChatHistoryEntry[]
  ) => Promise<CoachResponse>,
  stream?: CoachStream
): Promise<CoachResponse> {
  stream?.onPhase?.('reviewing');
  const draft = await dispatch(message);

  if (!draft.msg4User.trim()) {
    return draft;
  }

  try {
    const reviewed = await dispatch(
      getChatReviewInstruction(config.language ?? DEFAULT_LANG),
      stream,
      [
        { role: 'user', content: message },
        { role: 'coach', content: draft.msg4User },
      ]
    );

    if (!reviewed.msg4User.trim()) {
      stream?.onText(draft.msg4User);

      return draft;
    }

    return {
      ...reviewed,
      rememberMe: reviewed.rememberMe?.trim() ? reviewed.rememberMe : draft.rememberMe,
    };
  } catch (error) {
    if (error instanceof AiCancelledError) {
      throw error;
    }

    reportAiError(error, 'coachAI.reviewCoachReply');
    stream?.onText(draft.msg4User);

    return draft;
  }
}

export async function generateInsight(
  config: CoachAIConfig,
  systemPrompt: string,
  userMessage: string,
  recentConversation?: ChatHistoryEntry[],
  stream?: CoachStream
): Promise<string> {
  const hasHistory = Boolean(recentConversation?.length);
  const original = {
    systemPrompt: hasHistory ? systemPrompt : withLanguageNote(systemPrompt, config),
    history: recentConversation ?? [],
    userMessage: wrapUserContent(userMessage),
  };
  const send = async (
    request: typeof original,
    operation: string,
    target?: CoachStream
  ): Promise<string> =>
    stripTemplateTokens(
      await requestPlainText(
        config,
        operation,
        request.systemPrompt,
        request.history,
        request.userMessage,
        target,
        'insight'
      )
    );
  const draftOperation = hasHistory ? 'generateTextWithHistory' : 'generateText';
  const pipeline = THINKING_PIPELINE[await thinkingLevelFor(config)];
  const rounds = providerPolicyFor(config).skipsInsightFactCheck ? 0 : pipeline.reviewRounds;
  if (rounds === 0) {
    return send(original, draftOperation, stream);
  }

  stream?.onPhase?.('reviewing');
  const draft = await send(original, draftOperation);
  if (!draft.trim()) {
    return draft;
  }

  const data = [
    systemPrompt,
    ...(recentConversation ?? []).map((entry) => entry.content),
    userMessage,
  ].join('\n');
  const final = await reviewAndRevise({
    draft,
    rounds,
    critique: (current, round) =>
      send(
        followUpOf(original, {
          answer: current,
          instruction: getInsightFactCheckInstruction(ungroundedFigures(current, data), round > 0),
        }),
        'generateInsightFactCheck'
      ),
    accept: (current, revised) =>
      revised.trim() !== '' &&
      ungroundedFigures(revised, data).length <= ungroundedFigures(current, data).length,
    onError: (error) => reportAiError(error, 'coachAI.factCheckInsight'),
    isUnchanged: pipeline.earlyExit ? sameValue : undefined,
  });
  stream?.onText(final);

  return final;
}

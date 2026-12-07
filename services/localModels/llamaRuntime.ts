import * as Device from 'expo-device';
import { AppState, Platform } from 'react-native';

import type { LocalTextSampling } from '@/constants/localModels';
import { AiCancelledError, OnDeviceUnavailableError } from '@/utils/aiErrors';
import { reportAiEvent } from '@/utils/aiTelemetry';
import { handleError } from '@/utils/handleError';
import { extractLocalUsage, type LlmUsage } from '@/utils/llmUsage';
import { stripTemplateTokens } from '@/utils/localReplyShape';
import { captureException } from '@/utils/sentry';
import { createSerialQueue } from '@/utils/serialQueue';

import {
  readToolCalls,
  toEngineMessages,
  toEngineTools,
  toolTemplateOverride,
  withPhoto,
} from './localToolMessages';
import type { InstalledLocalModel } from './modelFolders';
import {
  localModelStore,
  localRouterStore,
  localTextModelStore,
  registerLocalModelUnloader,
} from './modelStore';

type LlamaModule = typeof import('llama.rn');
type LlamaContext = import('llama.rn').LlamaContext;

export const LOCAL_MODEL_IDLE_MS = 120_000;
export const LOCAL_PROJECTOR_IDLE_MS = 15_000;

export type LocalToolDefinition = { name: string; description: string; parameters: object };
export type LocalToolCall = { id?: string; name: string; arguments: string };
export type LocalChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls?: LocalToolCall[] }
  | { role: 'tool'; content: string; toolCallId: string };

export type LocalGenerateParams = {
  messages: LocalChatMessage[];
  schema?: object;
  tools?: LocalToolDefinition[];
  image?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
  onUsage?: (usage: LlmUsage) => void;
};

export type LocalGenerateResult = {
  text: string;
  toolCalls?: LocalToolCall[];
  timings?: {
    promptMs?: number;
    predictedMs?: number;
    promptPerSecond?: number;
    predictedPerSecond?: number;
  };
};

let context: LlamaContext | null = null;
let textSampling: LocalTextSampling | null = null;
let projectorAttached = false;
let loadedModelPath: string | null = null;
const queue = createSerialQueue();
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let busy = false;
let projectorTimer: ReturnType<typeof setTimeout> | null = null;
let stoppedByUnload = false;
let lifecycleInstalled = false;

function llama(): LlamaModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('llama.rn');
}

function plainPath(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

function clearIdleTimer() {
  if (!idleTimer) {
    return;
  }

  clearTimeout(idleTimer);
  idleTimer = null;
}

function clearProjectorTimer() {
  if (!projectorTimer) {
    return;
  }

  clearTimeout(projectorTimer);
  projectorTimer = null;
}

async function releaseProjector(): Promise<void> {
  if (busy || !context || !projectorAttached) {
    return;
  }

  projectorAttached = false;
  try {
    await context.releaseMultimodal();
  } catch (error) {
    void handleError(error, 'localModels.releaseProjector', { showSnackbar: false });
  }
}

function scheduleProjectorRelease() {
  clearProjectorTimer();
  if (!projectorAttached) {
    return;
  }

  projectorTimer = setTimeout(() => {
    projectorTimer = null;
    void queue.run(releaseProjector);
  }, LOCAL_PROJECTOR_IDLE_MS);
}

async function performUnload(): Promise<void> {
  clearIdleTimer();
  clearProjectorTimer();
  const current = context;
  context = null;
  textSampling = null;
  loadedModelPath = null;
  projectorAttached = false;
  if (!current) {
    return;
  }

  try {
    await current.releaseMultimodal().catch(() => undefined);
    await current.release();
  } catch (error) {
    void handleError(error, 'localModels.unload', { showSnackbar: false });
  }
}

export function unloadLocalModel(): Promise<void> {
  clearIdleTimer();
  if (busy && context) {
    stoppedByUnload = true;
    void context.stopCompletion().catch(() => undefined);
  }

  return queue.run(performUnload);
}

function scheduleIdleUnload() {
  clearIdleTimer();
  idleTimer = setTimeout(() => {
    if (!busy) {
      void unloadLocalModel();
    }
  }, LOCAL_MODEL_IDLE_MS);
}

function installLifecycle() {
  if (lifecycleInstalled) {
    return;
  }

  lifecycleInstalled = true;
  AppState.addEventListener('change', (next) => {
    if (next === 'background' && !busy) {
      void unloadLocalModel();
    }
  });
  if (Platform.OS === 'ios') {
    AppState.addEventListener('memoryWarning', () => {
      if (!busy) {
        void unloadLocalModel();
      }
    });
  }
}

async function chooseModel(params: LocalGenerateParams): Promise<InstalledLocalModel> {
  if (params.image) {
    const main = await localModelStore.getInstalled();
    if (!main?.projectorPath) {
      throw new OnDeviceUnavailableError('notReady');
    }

    return main;
  }

  const text = await localTextModelStore.getInstalled();
  const chosen = text ?? (await localModelStore.getInstalled());
  if (!chosen) {
    throw new OnDeviceUnavailableError('notReady');
  }

  return chosen;
}

async function ensureContext(installed: InstalledLocalModel): Promise<LlamaContext> {
  if (context && loadedModelPath === installed.modelPath) {
    return context;
  }

  if (context) {
    await performUnload();
  }

  installLifecycle();
  try {
    const next = await llama().initLlama({
      model: plainPath(installed.modelPath),
      n_ctx: installed.manifest.contextTokens,
      n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
      use_mlock: false,
      // Required by llama.rn when a projector is attached.
      ctx_shift: false,
    });
    context = next;
    loadedModelPath = installed.modelPath;
    textSampling = installed.manifest.textSampling ?? null;

    return next;
  } catch (error) {
    void captureException(error, {
      captureContext: { tags: { context: 'localModels.load', model: installed.manifest.id } },
    });
    throw new OnDeviceUnavailableError('loadFailed');
  }
}

async function attachProjector(ctx: LlamaContext, path: string, imageMaxTokens: number) {
  if (projectorAttached) {
    return;
  }

  let ok = false;
  try {
    ok = await ctx.initMultimodal({
      path: plainPath(path),
      use_gpu: Platform.OS === 'ios' && Device.isDevice,
      image_max_tokens: imageMaxTokens,
    });
  } catch (error) {
    void captureException(error, {
      captureContext: { tags: { context: 'localModels.projector' } },
    });
  }

  if (!ok) {
    reportAiEvent('local-model-projector-failed', { platform: Platform.OS });
    throw new OnDeviceUnavailableError('loadFailed');
  }

  projectorAttached = true;
}

function plainTextSampling(params: LocalGenerateParams): boolean {
  return !params.schema && !params.image && !params.tools;
}

async function run(params: LocalGenerateParams): Promise<LocalGenerateResult> {
  if (params.signal?.aborted) {
    throw new AiCancelledError();
  }

  clearIdleTimer();
  clearProjectorTimer();
  stoppedByUnload = false;
  busy = true;
  try {
    const installed = await chooseModel(params);
    const ctx = await ensureContext(installed);
    if (params.image && installed.projectorPath) {
      await attachProjector(ctx, installed.projectorPath, installed.manifest.imageMaxTokens);
    }

    const onAbort = () => {
      void ctx.stopCompletion();
    };

    params.signal?.addEventListener('abort', onAbort);
    try {
      if (params.signal?.aborted) {
        throw new AiCancelledError();
      }

      const plainSampling = plainTextSampling(params) ? textSampling : null;
      const chatTemplate = (ctx.model?.metadata as Record<string, unknown> | undefined)?.[
        'tokenizer.chat_template'
      ];
      // Only a tool request: llama.cpp needs a hint to read this model's template for tools.
      const toolTemplate = params.tools ? toolTemplateOverride(chatTemplate) : undefined;
      const result = await ctx.completion(
        {
          messages: params.image
            ? withPhoto(toEngineMessages(params.messages, chatTemplate), params.image)
            : toEngineMessages(params.messages, chatTemplate),
          jinja: true,
          n_predict: params.maxTokens ?? 1024,
          temperature: params.temperature ?? plainSampling?.temperature ?? 0.2,
          ...(plainSampling
            ? { min_p: plainSampling.minP, penalty_repeat: plainSampling.repeatPenalty }
            : {}),
          ...(params.tools
            ? {
                tools: toEngineTools(params.tools),
                tool_choice: 'auto',
                ...(toolTemplate ? { chat_template: toolTemplate } : {}),
              }
            : {}),
          ...(params.schema
            ? {
                response_format: {
                  type: 'json_schema' as const,
                  json_schema: { strict: true, schema: params.schema },
                },
              }
            : {}),
        },
        (data) => {
          if (data.token) {
            params.onDelta?.(data.token);
          }
        }
      );

      if (params.signal?.aborted || stoppedByUnload) {
        throw new AiCancelledError();
      }

      // `content` is what llama.cpp's own chat parser left (what llama-server returns as the message);
      // `text` is the raw stream, control tokens included. Prefer the parsed one, clean either.
      const replyText = stripTemplateTokens(
        result.content?.trim() ? result.content : (result.text ?? '')
      );

      const usage = extractLocalUsage(result);
      if (usage) {
        params.onUsage?.(usage);
      }

      return {
        text: replyText,
        ...(params.tools
          ? { toolCalls: readToolCalls((result as { tool_calls?: unknown }).tool_calls) }
          : {}),
        timings: {
          promptMs: result.timings?.prompt_ms,
          predictedMs: result.timings?.predicted_ms,
          promptPerSecond: result.timings?.prompt_per_second,
          predictedPerSecond: result.timings?.predicted_per_second,
        },
      };
    } finally {
      params.signal?.removeEventListener('abort', onAbort);
    }
  } finally {
    busy = false;
    stoppedByUnload = false;
    scheduleProjectorRelease();
    scheduleIdleUnload();
  }
}

export function generateWithLocalModel(params: LocalGenerateParams): Promise<LocalGenerateResult> {
  if (params.tools && params.schema) {
    return Promise.reject(new Error('A local request takes tools or a schema, never both.'));
  }

  clearIdleTimer();
  clearProjectorTimer();
  return queue.run(() => run(params));
}

/**
 * Loads the voice router's encoder, reads one text, and releases it again.
 *
 * Never give one context a second text. llama.rn keeps the last text's tokens and decodes only what
 * differs from them; an encoder has nothing cached for the rest, so the second text is read without
 * its opening (at least "query: " here) and comes out as other numbers. `clearCache` returns early
 * for a model with no cache, so a new context is the only clean one.
 */
async function embedOne(installed: InstalledLocalModel, text: string): Promise<number[]> {
  const { contextTokens } = installed.manifest;
  const encoder = await llama().initLlama({
    model: plainPath(installed.modelPath),
    embedding: true,
    pooling_type: 'mean',
    n_ctx: contextTokens,
    // An encoder reads its whole input in one batch.
    n_batch: contextTokens,
    n_ubatch: contextTokens,
    n_gpu_layers: 0,
    use_mlock: false,
  });
  try {
    // 2: scale to length one (Euclidean).
    const { embedding } = await encoder.embedding(text, { embd_normalize: 2 });

    return embedding;
  } finally {
    await encoder.release().catch((error: unknown) => {
      void handleError(error, 'localModels.unloadRouter', { showSnackbar: false });
    });
  }
}

async function embed(texts: readonly string[]): Promise<number[][] | null> {
  const installed = await localRouterStore.getInstalled();
  if (!installed) {
    return null;
  }

  const vectors: number[][] = [];
  for (const text of texts) {
    vectors.push(await embedOne(installed, text));
  }

  return vectors;
}

export function embedWithVoiceRouter(texts: readonly string[]): Promise<number[][] | null> {
  return queue.run(() => embed(texts));
}

export function isLocalModelLoaded(): boolean {
  return context !== null;
}

registerLocalModelUnloader(unloadLocalModel);

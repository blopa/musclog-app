import { z } from 'zod';

import {
  AI_MODEL_LIST_REVISION,
  CLAUDE_MODELS,
  DEFAULT_CLAUDE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  GEMINI_MODELS,
  OPENAI_MODELS,
} from '@/constants/ai';

export type ListedAiProvider = 'gemini' | 'openai' | 'claude';

export type AiProviderModels = { default: string; models: readonly string[] };

export type AiModelList = { revision: number } & Record<ListedAiProvider, AiProviderModels>;

export const AI_MODEL_LIST_PATH = 'data/ai-models/v1.json';
export const AI_MODEL_LIST_MAX_CHARS = 16_384;

const modelName = z.string().regex(/^[a-z0-9][a-z0-9._:-]{0,79}$/);

const providerModels = z
  .object({ default: modelName, models: z.array(modelName).min(1).max(30) })
  .refine(
    (provider) =>
      provider.models.includes(provider.default) &&
      new Set(provider.models).size === provider.models.length
  );

const aiModelListSchema = z.object({
  revision: z.number().int().min(2_026_000_000).max(2_147_483_647),
  gemini: providerModels,
  openai: providerModels,
  claude: providerModels,
});

function bundledProvider(
  entries: Record<string, { value: string }>,
  defaultModel: string
): AiProviderModels {
  return { default: defaultModel, models: Object.values(entries).map((entry) => entry.value) };
}

export const BUNDLED_AI_MODEL_LIST: AiModelList = {
  revision: AI_MODEL_LIST_REVISION,
  gemini: bundledProvider(GEMINI_MODELS, DEFAULT_GEMINI_MODEL),
  openai: bundledProvider(OPENAI_MODELS, DEFAULT_OPENAI_MODEL),
  claude: bundledProvider(CLAUDE_MODELS, DEFAULT_CLAUDE_MODEL),
};

export function parseAiModelList(text: string): AiModelList | null {
  if (text.length > AI_MODEL_LIST_MAX_CHARS) {
    return null;
  }

  try {
    const parsed = aiModelListSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

let current = BUNDLED_AI_MODEL_LIST;
const listeners = new Set<() => void>();

export function getAiModelList(): AiModelList {
  return current;
}

export function applyDownloadedAiModelList(downloaded: AiModelList | null): void {
  const next =
    downloaded && downloaded.revision > BUNDLED_AI_MODEL_LIST.revision
      ? downloaded
      : BUNDLED_AI_MODEL_LIST;
  if (next === current) {
    return;
  }

  current = next;
  listeners.forEach((listener) => listener());
}

export function subscribeAiModelList(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Resolves a stored model name against the active (or supplied) model list for `provider`,
 * falling back to that provider's default when empty, unknown, or retired.
 */
export function resolveAiModel(
  provider: ListedAiProvider,
  stored: string | null | undefined,
  list: AiModelList = getAiModelList()
): string {
  const { default: fallback, models } = list[provider];
  const model = stored?.trim();
  return model && models.includes(model) ? model : fallback;
}

/**
 * Ensures any change to the published model list is accompanied by a higher revision number.
 */
export function assertAiModelListRevision(previous: string | null, next: string): void {
  if (previous === null || previous === next) {
    return;
  }

  const published = parseAiModelList(previous);
  if (published && published.revision >= BUNDLED_AI_MODEL_LIST.revision) {
    throw new Error(
      `The AI model lists changed: raise AI_MODEL_LIST_REVISION in constants/ai.ts above ${published.revision}.`
    );
  }
}

/**
 * Builds the static JSON resource published at `AI_MODEL_LIST_PATH`.
 */
export function buildAiModelListResource() {
  const content = `${JSON.stringify(BUNDLED_AI_MODEL_LIST, null, 2)}\n`;

  return {
    path: AI_MODEL_LIST_PATH,
    content,
    check: (previous: string | null) => assertAiModelListRevision(previous, content),
  };
}

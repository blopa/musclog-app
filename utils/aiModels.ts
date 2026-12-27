import { type AiModelList, getAiModelList, type ListedAiProvider } from '@/utils/aiModelList';

function resolveModel(
  provider: ListedAiProvider,
  stored: string | null | undefined,
  list: AiModelList
): string {
  const { default: fallback, models } = list[provider];
  const model = stored?.trim();
  return model && models.includes(model) ? model : fallback;
}

export function resolveGeminiModel(
  stored: string | null | undefined,
  list: AiModelList = getAiModelList()
): string {
  return resolveModel('gemini', stored, list);
}

export function resolveOpenAiModel(
  stored: string | null | undefined,
  list: AiModelList = getAiModelList()
): string {
  return resolveModel('openai', stored, list);
}

export function resolveClaudeModel(
  stored: string | null | undefined,
  list: AiModelList = getAiModelList()
): string {
  return resolveModel('claude', stored, list);
}

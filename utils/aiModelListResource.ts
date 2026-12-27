import { BUNDLED_AI_MODEL_LIST, parseAiModelList } from '@/utils/aiModelList';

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

export function buildAiModelListResource() {
  const content = `${JSON.stringify(BUNDLED_AI_MODEL_LIST, null, 2)}\n`;

  return {
    path: 'data/ai-models/v1.json',
    content,
    check: (previous: string | null) => assertAiModelListRevision(previous, content),
  };
}

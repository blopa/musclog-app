import { loadStoredAiModelList } from '@/services/aiModelList';
import { resolveAiModel } from '@/utils/aiModelList';

import { isInvalidApiKeyError } from './aiErrors';

export type AiKeyTestResult = 'ok' | 'rejected' | 'network';

const KEY_TEST_TIMEOUT_MS = 15_000;

async function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Request timed out')), KEY_TEST_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function testApiKey(
  provider: 'gemini' | 'openai' | 'claude',
  apiKey: string,
  model?: string
): Promise<AiKeyTestResult> {
  const key = apiKey.trim();
  if (!key) {
    return 'rejected';
  }

  try {
    if (provider === 'gemini') {
      await loadStoredAiModelList();
      const { configureBasicGenAI } = await import('./gemini');
      const client = await configureBasicGenAI({
        apiKey: key,
        model: resolveAiModel('gemini', model),
        generationConfig: { maxOutputTokens: 1 },
      });
      await withTimeout(
        client.generateContent({ contents: [{ role: 'user', parts: [{ text: 'ping' }] }] })
      );
    } else if (provider === 'claude') {
      const { buildClaudeClient } = await import('./claude');
      const client = buildClaudeClient(key, 0);
      await withTimeout(client.models.list({ limit: 1 }));
    } else {
      const { default: OpenAI } = await import('openai');
      const client = new OpenAI({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 0 });
      await withTimeout(client.models.list());
    }

    return 'ok';
  } catch (error) {
    return isInvalidApiKeyError(error) ? 'rejected' : 'network';
  }
}

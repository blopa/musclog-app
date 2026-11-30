import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { type AiKeyTestResult, testApiKey } from '@/utils/aiKeyTest';

export type AiKeyProvider = 'gemini' | 'openai' | 'claude';

export async function testAndSaveApiKey(
  provider: AiKeyProvider,
  apiKey: string
): Promise<AiKeyTestResult> {
  const key = apiKey.trim();
  const result = await testApiKey(provider, key);
  if (result !== 'ok') {
    return result;
  }

  if (provider === 'gemini') {
    await SettingsService.setGoogleGeminiApiKey(key);
    await SettingsService.setEnableGoogleGemini(true);
  } else if (provider === 'claude') {
    await SettingsService.setClaudeApiKey(key);
    await SettingsService.set(SETTINGS.enableClaude, true);
  } else {
    await SettingsService.setOpenAiApiKey(key);
    await SettingsService.setEnableOpenAi(true);
  }

  return 'ok';
}

export async function enableFreeTier(): Promise<void> {
  await SettingsService.setUseMusclogFreeTier(true);
}

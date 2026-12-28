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
    await SettingsService.set(SETTINGS.googleGeminiApiKey, key);
    await SettingsService.set(SETTINGS.enableGoogleGemini, true);
  } else if (provider === 'claude') {
    await SettingsService.set(SETTINGS.claudeApiKey, key);
    await SettingsService.set(SETTINGS.enableClaude, true);
  } else {
    await SettingsService.set(SETTINGS.openAiApiKey, key);
    await SettingsService.set(SETTINGS.enableOpenAi, true);
  }

  return 'ok';
}

export async function enableFreeTier(): Promise<void> {
  await SettingsService.set(SETTINGS.useMusclogFreeTier, true);
}

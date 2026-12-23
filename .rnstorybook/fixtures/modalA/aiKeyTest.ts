import { action } from 'storybook/actions';

export async function testApiKey(provider: 'gemini' | 'openai' | 'claude', apiKey: string) {
  // Never send or log credentials entered in the catalogue.
  action('Test AI key (preview only)')(provider);
  return apiKey.trim() ? ('network' as const) : ('rejected' as const);
}

export const DEFAULT_GATEWAY_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_GATEWAY_MODEL = 'google/gemma-4-31b-it:free';

/**
 * An environment override, unless it is left over from the retired Cloudflare AI Gateway: that
 * gateway answers the OpenRouter key with `401 [{"code":2009,"message":"Unauthorized"}]` (2.17.2
 * shipped with the old EAS variable still set), and its model ids (`google-ai-studio/...`) mean
 * nothing to OpenRouter.
 */
export function resolveGatewaySetting(
  value: string | undefined,
  fallback: string,
  retired: RegExp
): string {
  const trimmed = value?.trim();

  return trimmed && !retired.test(trimmed) ? trimmed : fallback;
}

export const MUSCLOG_GATEWAY_BASE_URL = resolveGatewaySetting(
  process.env.EXPO_PUBLIC_MUSCLOG_GATEWAY_BASE_URL,
  DEFAULT_GATEWAY_BASE_URL,
  /gateway\.ai\.cloudflare\.com/i
);
export const MUSCLOG_GATEWAY_AUTH_TOKEN = process.env.EXPO_PUBLIC_MUSCLOG_GATEWAY_AUTH_TOKEN ?? '';
export const MUSCLOG_GATEWAY_MODEL = resolveGatewaySetting(
  process.env.EXPO_PUBLIC_MUSCLOG_GATEWAY_MODEL,
  DEFAULT_GATEWAY_MODEL,
  /^google-ai-studio\//i
);
export const MUSCLOG_GATEWAY_MAX_TOKENS = 2048;
export const MUSCLOG_GATEWAY_PROVIDER =
  process.env.EXPO_PUBLIC_MUSCLOG_GATEWAY_PROVIDER ?? 'google-ai-studio';

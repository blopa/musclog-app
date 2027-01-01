import { AI_PROVIDER_KINDS } from '@/constants/ai';
import { type SettingDefinition, SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { loadStoredAiModelList } from '@/services/aiModelList';
import { GatewayService } from '@/services/GatewayService';
import {
  getOnDeviceStatusSnapshot,
  refreshOnDeviceStatus,
} from '@/services/localModels/onDeviceStatusStore';
import { getSessionGrant, hostedAiBaseUrl } from '@/services/premium/premiumService';
import { ensureFailoverNotice } from '@/utils/aiFailoverNotice';
import { type ListedAiProvider, resolveAiModel } from '@/utils/aiModelList';
import { parseAiProviderOrder } from '@/utils/aiProviderOrder';
import type { CoachAIConfig, CoachAIProvider } from '@/utils/coachAI';
import { parseCustomHeaders } from '@/utils/customHeaders';
import { handleError } from '@/utils/handleError';
import { effectiveUseMusclogGateway } from '@/utils/musclogGatewayAvailability';
import { PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { setPromptLanguage } from '@/utils/promptLanguage';

async function currentModel(
  provider: ListedAiProvider,
  setting: SettingDefinition<string>
): Promise<string> {
  const [stored] = await Promise.all([SettingsService.get(setting), loadStoredAiModelList()]);
  return resolveAiModel(provider, stored);
}

async function localConfig(baseUrl: string, language: string): Promise<CoachAIConfig> {
  const [localKey, localModel, localHeaders] = await Promise.all([
    SettingsService.get(SETTINGS.localLlmApiKey),
    SettingsService.get(SETTINGS.localLlmModel),
    SettingsService.get(SETTINGS.localLlmHeaders),
  ]);
  return {
    provider: 'local',
    apiKey: localKey.trim() || 'ollama',
    model: localModel || 'llama3',
    baseUrl,
    headers: parseCustomHeaders(localHeaders),
    language,
  };
}

async function geminiConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'gemini',
    apiKey,
    model: await currentModel('gemini', SETTINGS.googleGeminiModel),
    language,
  };
}

async function openAiConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'openai',
    apiKey,
    model: await currentModel('openai', SETTINGS.openAiModel),
    language,
  };
}

async function claudeConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'claude',
    apiKey,
    model: await currentModel('claude', SETTINGS.claudeModel),
    language,
  };
}

type ProviderBuilder = (language: string) => Promise<CoachAIConfig>;

const PROVIDER_PROBES: Record<CoachAIProvider, () => Promise<ProviderBuilder | null>> = {
  hosted: async () => {
    if (!isPremiumUiEnabled() || !(await SettingsService.get(SETTINGS.useHostedAi))) {
      return null;
    }

    return async (language) => {
      const baseUrl = hostedAiBaseUrl();
      const grant = baseUrl ? await getSessionGrant() : null;
      const model = 'musclog-hosted';

      if (baseUrl && grant?.ok && grant.value.plan !== 'cloud') {
        const consentVersion = await SettingsService.get(SETTINGS.premiumConsentVersion);
        return {
          provider: 'hosted',
          // The OpenAI SDK appends `/chat/completions` to this, and the Worker serves it under
          // `/v1`: the bare host answered 404 on the first real Premium chat.
          baseUrl: `${baseUrl.replace(/\/+$/, '')}/v1`,
          apiKey: grant.value.sessionToken,
          ...(consentVersion === PREMIUM_CONSENT_VERSION
            ? { hostedConsentVersion: consentVersion }
            : {}),
          model,
          language,
        };
      }

      const refusal = grant?.ok ? 'subscription_required' : grant?.failure;

      return {
        provider: 'hosted',
        model,
        language,
        hostedGrantFailure: refusal ?? 'not_available',
      };
    };
  },
  gateway: async () =>
    effectiveUseMusclogGateway(await SettingsService.get(SETTINGS.useMusclogFreeTier))
      ? async (language) => GatewayService.buildGatewayConfig(language)
      : null,
  'on-device': async () =>
    (await SettingsService.getUseOnDeviceAi())
      ? async (language) => {
          const snapshot = getOnDeviceStatusSnapshot();
          const status = snapshot.initialized ? snapshot : await refreshOnDeviceStatus();

          return {
            provider: 'on-device',
            model: 'on-device',
            language,
            engine: status.engine,
            vision: status.capabilities.vision,
            textModel: status.capabilities.textModel,
            voiceRouter: status.capabilities.voiceRouter,
          };
        }
      : null,
  local: async () => {
    const [enabled, baseUrlRaw] = await Promise.all([
      SettingsService.get(SETTINGS.enableLocalLlm),
      SettingsService.get(SETTINGS.localLlmBaseUrl),
    ]);
    const baseUrl = baseUrlRaw.trim();

    return enabled && baseUrl ? (language) => localConfig(baseUrl, language) : null;
  },
  gemini: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.get(SETTINGS.enableGoogleGemini),
      SettingsService.get(SETTINGS.googleGeminiApiKey),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => geminiConfig(key, language) : null;
  },
  openai: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.get(SETTINGS.enableOpenAi),
      SettingsService.get(SETTINGS.openAiApiKey),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => openAiConfig(key, language) : null;
  },
  claude: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.get(SETTINGS.enableClaude),
      SettingsService.get(SETTINGS.claudeApiKey),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => claudeConfig(key, language) : null;
  },
};

async function requestLanguage(): Promise<string> {
  const [language, promptLanguage] = await Promise.all([
    SettingsService.getLanguage(),
    SettingsService.get(SETTINGS.promptLanguage),
  ]);
  setPromptLanguage(promptLanguage);

  return language;
}

export class AiService {
  static async hasConfiguredProvider(): Promise<boolean> {
    const probed = await Promise.all(AI_PROVIDER_KINDS.map((kind) => PROVIDER_PROBES[kind]()));

    return probed.some((build) => build !== null);
  }

  static async getAiConfig(): Promise<CoachAIConfig | null> {
    try {
      const [probed, order, fallbackEnabled, language] = await Promise.all([
        Promise.all(AI_PROVIDER_KINDS.map((provider) => PROVIDER_PROBES[provider]())),
        SettingsService.get(SETTINGS.aiProviderOrder),
        SettingsService.get(SETTINGS.aiFallback),
        requestLanguage(),
      ]);
      const builders = new Map(AI_PROVIDER_KINDS.map((kind, index) => [kind, probed[index]]));
      const usable = parseAiProviderOrder(order).flatMap((provider) => {
        const build = builders.get(provider);

        return build ? [{ provider, build: () => build(language) }] : [];
      });
      const [primary, ...fallbacks] = usable;
      if (!primary) {
        return null;
      }

      const config = await primary.build();

      if (!fallbackEnabled || fallbacks.length === 0) {
        return config;
      }

      ensureFailoverNotice();

      return { ...config, failover: { candidates: fallbacks } };
    } catch (error) {
      handleError(error, 'AiService.getAiConfig');
      console.error('[AiService] Error resolving AI config:', error);
      return null;
    }
  }

  static async getAiConfigForProvider(provider: CoachAIProvider): Promise<CoachAIConfig | null> {
    try {
      const [build, language] = await Promise.all([PROVIDER_PROBES[provider](), requestLanguage()]);

      return build ? await build(language) : null;
    } catch (error) {
      handleError(error, 'AiService.getAiConfigForProvider');
      console.error('[AiService] Error resolving AI config for provider:', error);
      return null;
    }
  }
}

export default AiService;

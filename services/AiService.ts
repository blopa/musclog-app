import { AI_PROVIDER_KINDS } from '@/constants/ai';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { GatewayService } from '@/services/GatewayService';
import {
  getOnDeviceStatusSnapshot,
  refreshOnDeviceStatus,
} from '@/services/localModels/onDeviceStatusStore';
import { getSessionGrant, hostedAiBaseUrl } from '@/services/premium/premiumService';
import { ensureFailoverNotice } from '@/utils/aiFailoverNotice';
import { resolveClaudeModel, resolveGeminiModel, resolveOpenAiModel } from '@/utils/aiModels';
import { parseAiProviderOrder } from '@/utils/aiProviderOrder';
import type { CoachAIConfig, CoachAIProvider } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { effectiveUseMusclogGateway } from '@/utils/musclogGatewayAvailability';
import { PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';

async function currentGeminiModel(): Promise<string> {
  const stored = await SettingsService.getGoogleGeminiModel();
  const model = resolveGeminiModel(stored);
  if (stored && stored !== model) {
    await SettingsService.setGoogleGeminiModel(model).catch((error) =>
      handleError(error, 'currentGeminiModel')
    );
  }

  return model;
}

async function currentOpenAiModel(): Promise<string> {
  const stored = await SettingsService.getOpenAiModel();
  const model = resolveOpenAiModel(stored);
  if (stored && stored !== model) {
    await SettingsService.setOpenAiModel(model).catch((error) =>
      handleError(error, 'currentOpenAiModel')
    );
  }

  return model;
}

async function currentClaudeModel(): Promise<string> {
  const stored = await SettingsService.get(SETTINGS.claudeModel);
  const model = resolveClaudeModel(stored);
  if (stored && stored !== model) {
    await SettingsService.set(SETTINGS.claudeModel, model).catch((error) =>
      handleError(error, 'currentClaudeModel')
    );
  }

  return model;
}

async function localConfig(baseUrl: string, language: string): Promise<CoachAIConfig> {
  const [localKey, localModel] = await Promise.all([
    SettingsService.getLocalLlmApiKey(),
    SettingsService.getLocalLlmModel(),
  ]);
  return {
    provider: 'local',
    apiKey: localKey.trim() || 'ollama',
    model: localModel || 'llama3',
    baseUrl,
    language,
  };
}

async function geminiConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'gemini',
    apiKey,
    model: await currentGeminiModel(),
    language,
  };
}

async function openAiConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'openai',
    apiKey,
    model: await currentOpenAiModel(),
    language,
  };
}

async function claudeConfig(apiKey: string, language: string): Promise<CoachAIConfig> {
  return {
    provider: 'claude',
    apiKey,
    model: await currentClaudeModel(),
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

      if (baseUrl && grant?.ok) {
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

      return {
        provider: 'hosted',
        model,
        language,
        hostedGrantFailure: grant && !grant.ok ? grant.failure : 'not_available',
      };
    };
  },
  gateway: async () =>
    effectiveUseMusclogGateway(await SettingsService.getUseMusclogFreeTier())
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
      SettingsService.getEnableLocalLlm(),
      SettingsService.getLocalLlmBaseUrl(),
    ]);
    const baseUrl = baseUrlRaw.trim();

    return enabled && baseUrl ? (language) => localConfig(baseUrl, language) : null;
  },
  gemini: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.getEnableGoogleGemini(),
      SettingsService.getGoogleGeminiApiKey(),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => geminiConfig(key, language) : null;
  },
  openai: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.getEnableOpenAi(),
      SettingsService.getOpenAiApiKey(),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => openAiConfig(key, language) : null;
  },
  claude: async () => {
    const [enabled, keyRaw] = await Promise.all([
      SettingsService.get(SETTINGS.enableClaude),
      SettingsService.getClaudeApiKey(),
    ]);
    const key = keyRaw.trim();

    return enabled && key ? (language) => claudeConfig(key, language) : null;
  },
};

export class AiService {
  static async getAiConfig(): Promise<CoachAIConfig | null> {
    try {
      const [probed, order, fallbackEnabled, language] = await Promise.all([
        Promise.all(AI_PROVIDER_KINDS.map((provider) => PROVIDER_PROBES[provider]())),
        SettingsService.get(SETTINGS.aiProviderOrder),
        SettingsService.get(SETTINGS.aiFallback),
        SettingsService.getLanguage(),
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
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'AiService.getAiConfig');
      console.error('[AiService] Error resolving AI config:', error);
      return null;
    }
  }

  static async getAiConfigForProvider(provider: CoachAIProvider): Promise<CoachAIConfig | null> {
    try {
      const [build, language] = await Promise.all([
        PROVIDER_PROBES[provider](),
        SettingsService.getLanguage(),
      ]);

      return build ? await build(language) : null;
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'AiService.getAiConfigForProvider');
      console.error('[AiService] Error resolving AI config for provider:', error);
      return null;
    }
  }
}

export default AiService;

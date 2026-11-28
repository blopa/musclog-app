import { AI_PROVIDER_KINDS } from '@/constants/ai';
import { SETTINGS } from '@/constants/settingDefinitions';
import { SettingsService } from '@/database/services/SettingsService';
import { GatewayService } from '@/services/GatewayService';
import {
  getOnDeviceStatusSnapshot,
  refreshOnDeviceStatus,
} from '@/services/localModels/onDeviceStatusStore';
import { getSessionGrant, hostedAiBaseUrl } from '@/services/premium/premiumService';
import { resolveClaudeModel, resolveGeminiModel, resolveOpenAiModel } from '@/utils/aiModels';
import type { CoachAIConfig, CoachAIProvider } from '@/utils/coachAI';
import { handleError } from '@/utils/handleError';
import { effectiveUseMusclogGateway } from '@/utils/musclogGatewayAvailability';
import { PREMIUM_CONSENT_VERSION } from '@/utils/premium/premiumConsent';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';

/**
 * The Gemini model to use, with a stored model that is no longer supported replaced by the
 * default and saved, so the settings screen shows what is actually being called.
 */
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

/** Builds the config of a provider that was found usable; the language is read once, alongside. */
type ProviderBuilder = (language: string) => Promise<CoachAIConfig>;

/**
 * Per provider: is it usable right now (switched on, with a key, available on this device)? When
 * it is, the answer is how to build its config, so a provider that loses the priority race costs
 * only the reads that decided it, never a config build with its side effects.
 */
const PROVIDER_PROBES: Record<CoachAIProvider, () => Promise<ProviderBuilder | null>> = {
  // Musclog Iron. Used whenever the person's switch is on in a Premium build: the data
  // recipient never changes silently (plan 8.6), so this provider never steps aside for another.
  // When it cannot answer (not enrolled, removed, offline, no base URL) the config still comes back,
  // carrying the failure, and the request throws a typed error instead of being sent elsewhere. The
  // grant is minted inside the builder, so a provider that loses the race never mints a token.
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
  // The free tier is offered in the native apps only (`musclogGatewayAvailability`), so its key is
  // not used from the public website.
  gateway: async () =>
    effectiveUseMusclogGateway(await SettingsService.getUseMusclogFreeTier())
      ? async (language) => GatewayService.buildGatewayConfig(language)
      : null,
  // Chosen on-device AI never steps aside for another provider: the data recipient would change.
  // When the engine is not ready (nothing downloaded yet, Apple Intelligence off) the config still
  // comes back and the request throws `OnDeviceUnavailableError`, which says what to fix.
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
  /**
   * Resolves the AI configuration based on user settings, from the first usable provider in
   * `AI_PROVIDER_KINDS`: Musclog Iron (hosted, first when switched on in a Premium build), the
   * Musclog free-tier gateway (it overrides every other provider when enabled), on-device AI, a local
   * LLM, then a Gemini, an OpenAI or a Claude key. Every provider is probed in
   * parallel, since the first AI call of a session used to wait for a dozen settings read one
   * after another; the priority only decides which of the answers wins.
   */
  static async getAiConfig(): Promise<CoachAIConfig | null> {
    try {
      const [builders, language] = await Promise.all([
        // AI_PROVIDER_KINDS is the one canonical priority order (first to last usable provider wins).
        Promise.all(AI_PROVIDER_KINDS.map((provider) => PROVIDER_PROBES[provider]())),
        SettingsService.getLanguage(),
      ]);
      const build = builders.find((candidate) => candidate !== null);

      return build ? await build(language) : null;
    } catch (error) {
      handleError(error, 'AiService.getAiConfig');
      console.error('[AiService] Error resolving AI config:', error);
      return null;
    }
  }

  /**
   * The configuration for ONE named provider, ignoring the priority order above. `getAiConfig`
   * answers "which provider does the app use"; this answers "is this particular provider ready",
   * which the setup chat needs: someone who just saved a Gemini key must talk to Gemini even while
   * the free tier or a local model would win the priority order. Null when that provider is not
   * usable (disabled, no key, unavailable on this device or platform).
   */
  static async getAiConfigForProvider(provider: CoachAIProvider): Promise<CoachAIConfig | null> {
    try {
      const [build, language] = await Promise.all([
        PROVIDER_PROBES[provider](),
        SettingsService.getLanguage(),
      ]);

      return build ? await build(language) : null;
    } catch (error) {
      handleError(error, 'AiService.getAiConfigForProvider');
      console.error('[AiService] Error resolving AI config for provider:', error);
      return null;
    }
  }
}

export default AiService;

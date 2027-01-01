import { Q } from '@nozbe/watermelondb';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { type AiProviderKind } from '@/constants/ai';
import { type HomeActionKey, parseHomeActions } from '@/constants/homeActions';
import { isStaticExport } from '@/constants/platform';
import {
  ENCRYPTED_SETTING_NAMES,
  type EncryptedSettingName,
  readFoodWeightUnits,
  readSetting,
  readSettings,
  SETTINGS,
} from '@/constants/settingDefinitions';
import {
  type AppLockScope,
  CONVERSATION_CONTEXT,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  THEME_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
} from '@/constants/settings';
import {
  DEFAULT_SETTINGS_STATE,
  REGISTERED_SETTINGS,
  type SettingsState,
} from '@/context/settingsDefaults';
import { database } from '@/database';
import { isDbReady, waitForDbReady } from '@/database/dbReady';
import { decodeSetting } from '@/database/decodeSetting';
import Setting from '@/database/models/Setting';
import { useKeyedAsync } from '@/hooks/useKeyedAsync';
import { useOnDeviceStatus } from '@/hooks/useOnDeviceStatus';
import { useAiModelList } from '@/services/aiModelList';
import { getInstallLook } from '@/services/installTheme';
import { refreshOnDeviceStatus } from '@/services/localModels/onDeviceStatusStore';
import { resolveAiModel } from '@/utils/aiModelList';
import { parseAiProviderOrder, usableProvidersInOrder } from '@/utils/aiProviderOrder';
import { setHapticFeedbackEnabled } from '@/utils/feedbackHaptics';
import { effectiveUseMusclogGateway } from '@/utils/musclogGatewayAvailability';
import { isPremiumUiEnabled } from '@/utils/premium/premiumUiFlag';
import { setPromptLanguage } from '@/utils/promptLanguage';
import {
  getSettingsMirror,
  type MirroredSettings,
  recordSettingsMirror,
} from '@/utils/settingsMirror';
import { normalizeThemeOption } from '@/utils/themeSelection';
import { FOCUS_PRESETS } from '@/utils/trackingFocusPreset';
import { getDefaultUnits, getHeightUnit, getWeightUnit } from '@/utils/units';

const defaultUnits = getDefaultUnits();

const DEFAULT_STATE: SettingsState = {
  ...DEFAULT_SETTINGS_STATE,
  units: defaultUnits,
  showFoodWeightUnits: defaultUnits === 'imperial',
};

function mirroredSettingsOf(state: SettingsState): MirroredSettings {
  return {
    theme: state.theme,
    themePlated: state.themePlated,
    themeBackground: state.themeBackground,
    language: state.language,
    units: state.units,
    appLockScopesRaw: state.appLockScopesRaw,
    trackingFocus: state.trackingFocus,
  };
}

function buildSettingsMap(settings: Setting[]): Map<string, string> {
  const best = new Map<string, { value: string; updatedAt: number }>();
  for (const s of settings) {
    const existing = best.get(s.type);
    if (!existing || s.updatedAt > existing.updatedAt) {
      best.set(s.type, { value: s.value, updatedAt: s.updatedAt });
    }
  }

  const result = new Map<string, string>();
  for (const [type, { value }] of best) {
    result.set(type, value);
  }

  return result;
}

function getString(map: Map<string, string>, type: string, defaultVal = ''): string {
  return map.get(type) ?? defaultVal;
}

function getBoolean(map: Map<string, string>, type: string, defaultVal = false): boolean {
  const v = map.get(type);
  if (v === undefined) {
    return defaultVal;
  }

  return v === 'true';
}

function deriveStateFromMap(map: Map<string, string>): SettingsState {
  const rawTheme = getString(map, THEME_SETTING_TYPE);
  const theme = normalizeThemeOption(rawTheme);

  const rawNavSlot1 = getString(map, NAV_SLOT_1_SETTING_TYPE);
  const rawNavSlot2 = getString(map, NAV_SLOT_2_SETTING_TYPE);
  const rawNavSlot3 = getString(map, NAV_SLOT_3_SETTING_TYPE);
  const rawConversationContext = getString(map, CONVERSATION_CONTEXT);
  const registered = readSettings(map, REGISTERED_SETTINGS);

  return {
    ...registered,
    theme,
    encryptedSecretsRaw: JSON.stringify(
      ENCRYPTED_SETTING_NAMES.map((name) => map.get(SETTINGS[name].type) ?? null)
    ),
    useOnDeviceAi: getBoolean(map, USE_ON_DEVICE_AI_SETTING_TYPE, false),
    navSlot1: (rawNavSlot1 as NavItemKey) || FOCUS_PRESETS.both.navSlot1,
    navSlot2: (rawNavSlot2 as NavItemKey) || FOCUS_PRESETS.both.navSlot2,
    navSlot3: (rawNavSlot3 as NavItemKey) || FOCUS_PRESETS.both.navSlot3,
    conversationContext:
      (rawConversationContext as 'general' | 'exercise' | 'nutrition') || 'general',
    showFoodWeightUnits: readFoodWeightUnits(map, registered.units),
    cycleQuickLogRaw: readSetting(map, SETTINGS.cycleQuickLog),
    appLockScopesRaw: map.get(SETTINGS.appLockScopes.type) ?? '',
    activeGymId: readSetting(map, SETTINGS.activeGymId) ?? '',
    homeActionsRaw: map.get(SETTINGS.homeActions.type) ?? '',
    isLoading: false,
  };
}

type DecryptedSecrets = Record<EncryptedSettingName, string>;

export type SettingsContextType = Omit<
  SettingsState,
  'homeActionsRaw' | 'appLockScopesRaw' | 'encryptedSecretsRaw'
> &
  DecryptedSecrets & {
    weightUnit: 'kg' | 'lbs';
    heightUnit: 'cm' | 'in';
    isAiConfigured: boolean;
    isAiMealPhotoEnabled: boolean;
    aiProvider: AiProviderKind | null;
    aiProviderPriority: readonly AiProviderKind[];
    aiUsableProviders: readonly AiProviderKind[];
    homeActions: readonly HomeActionKey[];
    appLockScopes: readonly AppLockScope[];
    appLockScopesPending: boolean;
  };

const EMPTY_DECRYPTED_SECRETS = Object.fromEntries(
  ENCRYPTED_SETTING_NAMES.map((name) => [name, ''])
) as DecryptedSecrets;

async function decryptSecrets(encryptedSecretsRaw: string): Promise<DecryptedSecrets> {
  const values: (string | null)[] = JSON.parse(encryptedSecretsRaw);
  const entries = await Promise.all(
    ENCRYPTED_SETTING_NAMES.map(
      async (name, index) =>
        [name, await decodeSetting(SETTINGS[name], values[index] ?? undefined)] as const
    )
  );

  return Object.fromEntries(entries) as DecryptedSecrets;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SettingsState>(() => ({
    ...DEFAULT_STATE,
    ...getInstallLook(),
    ...getSettingsMirror(),
  }));
  const [lockScopesUnknownAtMount] = useState(() => getSettingsMirror() === null && isDbReady());
  useEffect(() => {
    if (isStaticExport) {
      // eslint-disable-next-line react-hooks/set-state-in-effect, react-you-might-not-need-an-effect/no-initialize-state -- the exported HTML must render the same loading state as the browser's first render, so the static export leaves loading only after mount
      setState((prev) => ({ ...prev, isLoading: false }));
      return;
    }

    let cancelled = false;
    let subscription: { unsubscribe: () => void } | undefined;

    async function subscribeWhenDbReady() {
      try {
        await waitForDbReady();
        if (cancelled) {
          return;
        }

        const query = database.get<Setting>('settings').query(Q.where('deleted_at', Q.eq(null)));
        subscription = query.observeWithColumns(['value']).subscribe({
          next: (settings) => {
            const next = deriveStateFromMap(buildSettingsMap(settings));
            recordSettingsMirror(mirroredSettingsOf(next));
            setPromptLanguage(next.promptLanguage);
            setState((prev) => {
              const keys = Object.keys(next) as (keyof SettingsState)[];
              const hasChanged = keys.some((k) => prev[k] !== next[k]);
              return hasChanged ? next : prev;
            });
          },
          error: () => {
            if (!cancelled) {
              setState((prev) => ({ ...prev, isLoading: false }));
            }
          },
        });
      } catch {
        if (!cancelled) {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
      }
    }

    void subscribeWhenDbReady();

    return () => {
      cancelled = true;
      subscription?.unsubscribe();
    };
  }, []);

  const secrets = useKeyedAsync(
    state.encryptedSecretsRaw || null,
    decryptSecrets,
    EMPTY_DECRYPTED_SECRETS,
    { scope: 'SettingsContext.decryptSecrets' }
  );
  const decryptedApiKeys = secrets.isLoading ? secrets.previous : secrets.value;

  const hostedOn = isPremiumUiEnabled() && state.useHostedAi;

  const aiProviderPriority = useMemo(
    () => parseAiProviderOrder(state.aiProviderOrder),
    [state.aiProviderOrder]
  );

  const aiUsableProviders = useMemo<readonly AiProviderKind[]>(() => {
    const usable: Record<AiProviderKind, boolean> = {
      hosted: hostedOn,
      gateway: effectiveUseMusclogGateway(state.useMusclogFreeTier),
      'on-device': state.useOnDeviceAi,
      local: state.enableLocalLlm && state.localLlmBaseUrl.trim() !== '',
      gemini: state.enableGoogleGemini && decryptedApiKeys.googleGeminiApiKey.trim() !== '',
      openai: state.enableOpenAi && decryptedApiKeys.openAiApiKey.trim() !== '',
      claude: state.enableClaude && decryptedApiKeys.claudeApiKey.trim() !== '',
    };

    return usableProvidersInOrder(aiProviderPriority, usable);
  }, [
    aiProviderPriority,
    hostedOn,
    state.useMusclogFreeTier,
    state.useOnDeviceAi,
    state.enableLocalLlm,
    state.localLlmBaseUrl,
    state.enableGoogleGemini,
    decryptedApiKeys.googleGeminiApiKey,
    state.enableOpenAi,
    decryptedApiKeys.openAiApiKey,
    state.enableClaude,
    decryptedApiKeys.claudeApiKey,
  ]);

  const aiProvider = aiUsableProviders[0] ?? null;
  const isAiConfigured = aiProvider !== null;

  // Apple's system model takes no images, so photo features are off when it would answer. The
  // downloaded model reads photos once its projector is installed. Hosted takes photos: /v1/config
  // decides at call time.
  const onDeviceStatus = useOnDeviceStatus();
  const isAiMealPhotoEnabled =
    aiProvider !== null && (aiProvider !== 'on-device' || onDeviceStatus.capabilities.vision);

  useEffect(() => {
    if (!state.isLoading && state.useOnDeviceAi) {
      void refreshOnDeviceStatus();
    }
  }, [state.isLoading, state.useOnDeviceAi, state.onDeviceEngine]);

  useEffect(() => {
    setHapticFeedbackEnabled(state.hapticFeedback);
  }, [state.hapticFeedback]);

  const homeActions = useMemo(() => parseHomeActions(state.homeActionsRaw), [state.homeActionsRaw]);

  const appLockScopes = useMemo(
    () => SETTINGS.appLockScopes.parse(state.appLockScopesRaw),
    [state.appLockScopesRaw]
  );

  const appLockScopesPending = lockScopesUnknownAtMount && state.isLoading;
  const aiModelList = useAiModelList();

  const value = useMemo(() => {
    const {
      homeActionsRaw: _homeActionsRaw,
      appLockScopesRaw: _appLockScopesRaw,
      encryptedSecretsRaw: _encryptedSecretsRaw,
      ...publicState
    } = state;

    return {
      ...publicState,
      ...decryptedApiKeys,
      googleGeminiModel: resolveAiModel('gemini', state.googleGeminiModel, aiModelList),
      openAiModel: resolveAiModel('openai', state.openAiModel, aiModelList),
      claudeModel: resolveAiModel('claude', state.claudeModel, aiModelList),
      homeActions,
      appLockScopes,
      appLockScopesPending,
      aiProviderPriority,
      aiUsableProviders,
      isAiConfigured,
      isAiMealPhotoEnabled,
      aiProvider,
      weightUnit: getWeightUnit(state.units),
      heightUnit: getHeightUnit(state.units),
    };
  }, [
    state,
    decryptedApiKeys,
    aiModelList,
    homeActions,
    appLockScopes,
    appLockScopesPending,
    aiProviderPriority,
    aiUsableProviders,
    isAiConfigured,
    isAiMealPhotoEnabled,
    aiProvider,
  ]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettingsContext(): SettingsContextType {
  const context = useContext(SettingsContext);
  if (context === undefined) {
    throw new Error('useSettingsContext must be used within a SettingsProvider');
  }

  return context;
}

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
  ANONYMOUS_BUG_REPORT_SETTING_TYPE,
  type AppLockScope,
  CHART_TOOLTIP_POSITION_SETTING_TYPE,
  type ChartTooltipPosition,
  CONVERSATION_CONTEXT,
  DAILY_NUTRITION_INSIGHTS_SETTING_TYPE,
  FOOD_SEARCH_SOURCE_SETTING_TYPE,
  HOME_ACTIONS_SETTING_TYPE,
  HOME_SUMMARY_CARD_SETTING_TYPE,
  type HomeSummaryCard,
  LANGUAGE_SETTING_TYPE,
  MAX_AI_MEMORIES_SETTING_TYPE,
  NAV_SLOT_1_SETTING_TYPE,
  NAV_SLOT_2_SETTING_TYPE,
  NAV_SLOT_3_SETTING_TYPE,
  type NavItemKey,
  normalizeFoodSearchSource,
  NOTIFICATIONS_SETTING_TYPE,
  NUTRITION_DISPLAY_SETTING_TYPE,
  NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE,
  type NutritionLogHistoryDays,
  PROGRESSION_MODE_SETTING_TYPE,
  type ProgressionMode,
  THEME_SETTING_TYPE,
  type Units,
  UNITS_SETTING_TYPE,
  USE_ON_DEVICE_AI_SETTING_TYPE,
  WORKOUT_HISTORY_DAYS_SETTING_TYPE,
  WORKOUT_INSIGHTS_SETTING_TYPE,
  type WorkoutHistoryDays,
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
import { DEFAULT_LANG } from '@/lang/lang';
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
  language: DEFAULT_LANG,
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

function getNumber(map: Map<string, string>, type: string, defaultVal = 0): number {
  const v = map.get(type);
  if (v === undefined) {
    return defaultVal;
  }

  return parseInt(v, 10) || defaultVal;
}

function deriveStateFromMap(map: Map<string, string>): SettingsState {
  const rawTheme = getString(map, THEME_SETTING_TYPE);
  const theme = normalizeThemeOption(rawTheme);

  const rawUnits = getString(map, UNITS_SETTING_TYPE);
  let units: Units;
  if (rawUnits === '1') {
    units = 'imperial';
  } else if (rawUnits === '0') {
    units = 'metric';
  } else {
    units = getDefaultUnits();
  }

  const rawNavSlot1 = getString(map, NAV_SLOT_1_SETTING_TYPE);
  const rawNavSlot2 = getString(map, NAV_SLOT_2_SETTING_TYPE);
  const rawNavSlot3 = getString(map, NAV_SLOT_3_SETTING_TYPE);
  const rawFoodSearchSource = map.get(FOOD_SEARCH_SOURCE_SETTING_TYPE);
  const rawNutritionLogHistoryDays = getString(map, NUTRITION_LOG_HISTORY_DAYS_SETTING_TYPE);
  const rawWorkoutHistoryDays = getString(map, WORKOUT_HISTORY_DAYS_SETTING_TYPE);
  const rawConversationContext = getString(map, CONVERSATION_CONTEXT);
  const rawChartTooltipPosition = getString(map, CHART_TOOLTIP_POSITION_SETTING_TYPE);
  const language = getString(map, LANGUAGE_SETTING_TYPE, DEFAULT_LANG);
  const maxAiMemories = getNumber(map, MAX_AI_MEMORIES_SETTING_TYPE, 50);
  const rawProgressionMode = getString(map, PROGRESSION_MODE_SETTING_TYPE);
  const progressionMode: ProgressionMode =
    rawProgressionMode === 'weight_first' ? 'weight_first' : 'reps_first';
  const rawHomeSummaryCard = getString(map, HOME_SUMMARY_CARD_SETTING_TYPE);
  const homeSummaryCard: HomeSummaryCard =
    rawHomeSummaryCard === 'weekly_streak' ? 'weekly_streak' : 'daily_summary';

  return {
    ...readSettings(map, REGISTERED_SETTINGS),
    language,
    units,
    theme,
    anonymousBugReport: getBoolean(map, ANONYMOUS_BUG_REPORT_SETTING_TYPE, true),
    encryptedSecretsRaw: JSON.stringify(
      ENCRYPTED_SETTING_NAMES.map((name) => map.get(SETTINGS[name].type) ?? null)
    ),
    dailyNutritionInsights: getBoolean(map, DAILY_NUTRITION_INSIGHTS_SETTING_TYPE, false),
    workoutInsights: getBoolean(map, WORKOUT_INSIGHTS_SETTING_TYPE),
    notifications: getBoolean(map, NOTIFICATIONS_SETTING_TYPE, true),
    useOnDeviceAi: getBoolean(map, USE_ON_DEVICE_AI_SETTING_TYPE, false),
    navSlot1: (rawNavSlot1 as NavItemKey) || FOCUS_PRESETS.both.navSlot1,
    navSlot2: (rawNavSlot2 as NavItemKey) || FOCUS_PRESETS.both.navSlot2,
    navSlot3: (rawNavSlot3 as NavItemKey) || FOCUS_PRESETS.both.navSlot3,
    foodSearchSource: normalizeFoodSearchSource(rawFoodSearchSource),
    conversationContext:
      (rawConversationContext as 'general' | 'exercise' | 'nutrition') || 'general',
    chartTooltipPosition: (rawChartTooltipPosition as ChartTooltipPosition) || 'right',
    maxAiMemories,
    showFoodWeightUnits: readFoodWeightUnits(map, units),
    cycleQuickLogRaw: readSetting(map, SETTINGS.cycleQuickLog),
    appLockScopesRaw: map.get(SETTINGS.appLockScopes.type) ?? '',
    progressionMode,
    activeGymId: readSetting(map, SETTINGS.activeGymId) ?? '',
    nutritionDisplay: getString(map, NUTRITION_DISPLAY_SETTING_TYPE, '11111'),
    nutritionLogHistoryDays: (rawNutritionLogHistoryDays as NutritionLogHistoryDays) || 'none',
    workoutHistoryDays: (rawWorkoutHistoryDays as WorkoutHistoryDays) || 'none',
    homeSummaryCard,
    homeActionsRaw: map.get(HOME_ACTIONS_SETTING_TYPE) ?? '',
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

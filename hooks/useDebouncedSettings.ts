import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { SETTINGS } from '@/constants/settingDefinitions';
import type { SettingsContextType } from '@/context/SettingsContext';
import { SettingsService } from '@/database/services/SettingsService';

import { useSettings } from './useSettings';

type SettingValue = string | boolean | number;
type PendingSave = { value: SettingValue; save: (value: SettingValue) => Promise<void> };

const DEBOUNCED_SETTINGS = {
  connectHealthData: SettingsService.setConnectHealthData,
  readHealthData: SettingsService.setReadHealthData,
  writeHealthData: SettingsService.setWriteHealthData,
  anonymousBugReport: SettingsService.setAnonymousBugReport,
  enableGoogleGemini: SettingsService.setEnableGoogleGemini,
  enableOpenAi: SettingsService.setEnableOpenAi,
  enableClaude: (value: boolean) => SettingsService.set(SETTINGS.enableClaude, value),
  enableLocalLlm: SettingsService.setEnableLocalLlm,
  dailyNutritionInsights: SettingsService.setDailyNutritionInsights,
  workoutInsights: SettingsService.setWorkoutInsights,
  notifications: SettingsService.setNotifications,
  notificationsWorkoutReminders: SettingsService.setNotificationsWorkoutReminders,
  notificationsActiveWorkout: SettingsService.setNotificationsActiveWorkout,
  notificationsNutritionOverview: SettingsService.setNotificationsNutritionOverview,
  notificationsMenstrualCycle: SettingsService.setNotificationsMenstrualCycle,
  notificationsRestTimer: SettingsService.setNotificationsRestTimer,
  notificationsWorkoutDuration: SettingsService.setNotificationsWorkoutDuration,
  useOcrBeforeAi: SettingsService.setUseOcrBeforeAi,
  useMusclogFreeTier: SettingsService.setUseMusclogFreeTier,
  sendFoundationFoodsToLlm: SettingsService.setSendFoundationFoodsToLlm,
  thinkingLevel: (level: SettingsContextType['thinkingLevel']) =>
    SettingsService.set(SETTINGS.thinkingLevel, level),
  units: SettingsService.setUnits,
  foodSearchSource: SettingsService.setFoodSearchSource,
  conversationContext: SettingsService.setCoachConversationContext,
  chartTooltipPosition: SettingsService.setChartTooltipPosition,
  language: SettingsService.setLanguage,
  maxAiMemories: SettingsService.setMaxAiMemories,
  showDailyMoodPrompt: SettingsService.setShowDailyMoodPrompt,
  showDailyWaterPrompt: SettingsService.setShowDailyWaterPrompt,
  showDailySupplementPrompt: SettingsService.setShowDailySupplementPrompt,
  alwaysAllowFoodEditing: SettingsService.setAlwaysAllowFoodEditing,
  showWeightPrediction: SettingsService.setShowWeightPrediction,
  requireExportEncryption: SettingsService.setRequireExportEncryption,
  disableMinimumCalories: SettingsService.setDisableMinimumCalories,
  useBfForCalculations: SettingsService.setUseBfForCalculations,
  intuitiveEatingMode: SettingsService.setIntuitiveEatingMode,
  enableFastedDay: SettingsService.setEnableFastedDay,
  includeFiberInCarbs: SettingsService.setIncludeFiberInCarbs,
  progressionMode: SettingsService.setProgressionMode,
  advancedDataManagement: SettingsService.setAdvancedDataManagement,
  bleGenerateChartPayload: SettingsService.setBleGenerateChartPayload,
  nutritionLogHistoryDays: SettingsService.setNutritionLogHistoryDays,
  workoutHistoryDays: SettingsService.setWorkoutHistoryDays,
  aiImageQuality: (tier: SettingsContextType['aiImageQuality']) =>
    SettingsService.set(SETTINGS.aiImageQuality, tier),
  aiMealCameraFlow: (flow: SettingsContextType['aiMealCameraFlow']) =>
    SettingsService.set(SETTINGS.aiMealCameraFlow, flow),
} satisfies {
  [K in keyof SettingsContextType]?: (value: SettingsContextType[K]) => Promise<void>;
};

const createStore = () => ({
  pendingKeys: new Set<string>(),
  timeouts: new Map<string, ReturnType<typeof setTimeout>>(),
  pendingValues: new Map<string, PendingSave>(),
});

type DebouncedKey = keyof typeof DEBOUNCED_SETTINGS;

export const DEBOUNCED_SETTING_KEYS = Object.keys(DEBOUNCED_SETTINGS) as DebouncedKey[];

type Handlers = {
  [K in DebouncedKey as `handle${Capitalize<K>}Change`]: (value: SettingsContextType[K]) => void;
};

type OptimisticValues = { [K in DebouncedKey]: SettingsContextType[K] };

export function useDebouncedSettings(debounceMs = 200) {
  const actualSettings = useSettings();

  const [localSettings, setLocalSettings] = useState<Record<string, SettingValue>>({});

  const [store] = useState(createStore);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);

  const initialized = useRef(false);
  useLayoutEffect(() => {
    if (!initialized.current && !actualSettings.isLoading) {
      initialized.current = true;
      const keys = DEBOUNCED_SETTING_KEYS;

      const initial: Record<string, SettingValue> = {};
      for (const k of keys) {
        if (actualSettings[k] !== undefined) {
          initial[k] = actualSettings[k] as SettingValue;
        }
      }

      setLocalSettings(initial);
    }
  }, [actualSettings]);

  useEffect(() => {
    if (actualSettings.isLoading) {
      return;
    }

    // Named helper, not a bare setState in the effect body (`react-hooks/set-state-in-effect`).
    const syncFromDb = () =>
      setLocalSettings((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const key of Object.keys(prev)) {
          if (store.pendingKeys.has(key)) {
            continue;
          }

          const dbVal = actualSettings[key as keyof typeof actualSettings] as SettingValue;
          if (dbVal !== undefined && prev[key] !== dbVal) {
            next[key] = dbVal;
            changed = true;
          }
        }

        return changed ? next : prev;
      });

    syncFromDb();
  }, [actualSettings, store]);

  const handlers = useMemo(() => {
    const createSettingHandler =
      (settingKey: string, saveFunction: (value: never) => Promise<void>) =>
      (newValue: SettingValue) => {
        setLocalSettings((prev) => ({ ...prev, [settingKey]: newValue }));

        store.pendingKeys.add(settingKey);
        setHasPendingChanges(true);
        const save = saveFunction as (value: SettingValue) => Promise<void>;
        store.pendingValues.set(settingKey, { value: newValue, save });

        clearTimeout(store.timeouts.get(settingKey));

        store.timeouts.set(
          settingKey,
          setTimeout(() => {
            store.timeouts.delete(settingKey);
            store.pendingValues.delete(settingKey);

            save(newValue)
              .catch((error) => {
                console.error(`[useDebouncedSettings] Error saving ${settingKey}:`, error);
              })
              .finally(() => {
                store.pendingKeys.delete(settingKey);
                setHasPendingChanges(store.pendingKeys.size > 0);
              });
          }, debounceMs)
        );
      };

    const built: Record<string, (value: SettingValue) => void> = {};
    for (const key of DEBOUNCED_SETTING_KEYS) {
      built[`handle${key.charAt(0).toUpperCase()}${key.slice(1)}Change`] = createSettingHandler(
        key,
        DEBOUNCED_SETTINGS[key]
      );
    }

    return built as unknown as Handlers;
  }, [debounceMs, store]);

  const flushAllPendingChanges = useCallback(async () => {
    const entries = [...store.pendingValues.entries()];
    for (const [settingKey, { value, save }] of entries) {
      clearTimeout(store.timeouts.get(settingKey));
      store.timeouts.delete(settingKey);
      store.pendingValues.delete(settingKey);

      try {
        await save(value);
      } catch (error) {
        console.error(`[useDebouncedSettings] Error flushing ${settingKey}:`, error);
      } finally {
        store.pendingKeys.delete(settingKey);
        setHasPendingChanges(store.pendingKeys.size > 0);
      }
    }
  }, [store]);

  const cleanup = useCallback(() => {
    for (const t of store.timeouts.values()) {
      clearTimeout(t);
    }

    store.timeouts.clear();
  }, [store]);

  const optimistic = {} as Record<string, unknown>;
  for (const key of DEBOUNCED_SETTING_KEYS) {
    optimistic[key] = localSettings[key] ?? actualSettings[key];
  }

  return {
    ...(optimistic as OptimisticValues),

    actualConnectHealthData: actualSettings.connectHealthData,
    actualReadHealthData: actualSettings.readHealthData,
    actualWriteHealthData: actualSettings.writeHealthData,

    ...handlers,

    flushAllPendingChanges,
    cleanup,
    hasPendingChanges,
  };
}

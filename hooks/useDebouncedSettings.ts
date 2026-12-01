import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { type SettingDefinition, SETTINGS } from '@/constants/settingDefinitions';
import type { SettingsContextType } from '@/context/SettingsContext';
import { SettingsService } from '@/database/services/SettingsService';

import { useSettings } from './useSettings';

type SettingValue = string | boolean | number;
type PendingSave = { save: () => Promise<void> };

const DEBOUNCED_SETTINGS = {
  connectHealthData: SETTINGS.connectHealthData,
  readHealthData: SETTINGS.readHealthData,
  writeHealthData: SETTINGS.writeHealthData,
  anonymousBugReport: SettingsService.setAnonymousBugReport,
  enableGoogleGemini: SettingsService.setEnableGoogleGemini,
  enableOpenAi: SettingsService.setEnableOpenAi,
  enableClaude: SETTINGS.enableClaude,
  enableLocalLlm: SettingsService.setEnableLocalLlm,
  dailyNutritionInsights: SettingsService.setDailyNutritionInsights,
  workoutInsights: SettingsService.setWorkoutInsights,
  notifications: SettingsService.setNotifications,
  notificationsWorkoutReminders: SETTINGS.notificationsWorkoutReminders,
  notificationsActiveWorkout: SETTINGS.notificationsActiveWorkout,
  notificationsNutritionOverview: SETTINGS.notificationsNutritionOverview,
  notificationsMenstrualCycle: SETTINGS.notificationsMenstrualCycle,
  notificationsRestTimer: SETTINGS.notificationsRestTimer,
  notificationsWorkoutDuration: SETTINGS.notificationsWorkoutDuration,
  useOcrBeforeAi: SETTINGS.useOcrBeforeAi,
  useMusclogFreeTier: SETTINGS.useMusclogFreeTier,
  sendFoundationFoodsToLlm: SETTINGS.sendFoundationFoodsToLlm,
  thinkingLevel: SETTINGS.thinkingLevel,
  units: SettingsService.setUnits,
  foodSearchSource: SettingsService.setFoodSearchSource,
  conversationContext: SettingsService.setCoachConversationContext,
  chartTooltipPosition: SettingsService.setChartTooltipPosition,
  language: SettingsService.setLanguage,
  maxAiMemories: SettingsService.setMaxAiMemories,
  showDailyMoodPrompt: SETTINGS.showDailyMoodPrompt,
  showDailyWaterPrompt: SETTINGS.showDailyWaterPrompt,
  showDailySupplementPrompt: SETTINGS.showDailySupplementPrompt,
  alwaysAllowFoodEditing: SETTINGS.alwaysAllowFoodEditing,
  showWeightPrediction: SETTINGS.showWeightPrediction,
  requireExportEncryption: SETTINGS.requireExportEncryption,
  disableMinimumCalories: SETTINGS.disableMinimumCalories,
  useBfForCalculations: SETTINGS.useBfForCalculations,
  intuitiveEatingMode: SETTINGS.intuitiveEatingMode,
  enableFastedDay: SETTINGS.enableFastedDay,
  includeFiberInCarbs: SETTINGS.includeFiberInCarbs,
  progressionMode: SettingsService.setProgressionMode,
  advancedDataManagement: SETTINGS.advancedDataManagement,
  bleGenerateChartPayload: SETTINGS.bleGenerateChartPayload,
  nutritionLogHistoryDays: SettingsService.setNutritionLogHistoryDays,
  workoutHistoryDays: SettingsService.setWorkoutHistoryDays,
  aiImageQuality: SETTINGS.aiImageQuality,
  aiMealCameraFlow: SETTINGS.aiMealCameraFlow,
} satisfies {
  [K in keyof SettingsContextType]?:
    SettingDefinition<SettingsContextType[K]> | ((value: SettingsContextType[K]) => Promise<void>);
};

const createStore = () => ({
  pendingKeys: new Set<string>(),
  timeouts: new Map<string, ReturnType<typeof setTimeout>>(),
  pendingValues: new Map<string, PendingSave>(),
});

type DebouncedKey = keyof typeof DEBOUNCED_SETTINGS;

const typedSettings: {
  [K in DebouncedKey]:
    SettingDefinition<SettingsContextType[K]> | ((value: SettingsContextType[K]) => Promise<void>);
} = DEBOUNCED_SETTINGS;

export const DEBOUNCED_SETTING_KEYS = Object.keys(DEBOUNCED_SETTINGS) as DebouncedKey[];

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

  const handleChange = useCallback(
    <K extends DebouncedKey>(settingKey: K, newValue: SettingsContextType[K]) => {
      setLocalSettings((prev) => ({ ...prev, [settingKey]: newValue }));
      store.pendingKeys.add(settingKey);
      setHasPendingChanges(true);
      const setting = typedSettings[settingKey];
      const save = () =>
        typeof setting === 'function' ? setting(newValue) : SettingsService.set(setting, newValue);
      store.pendingValues.set(settingKey, { save });
      clearTimeout(store.timeouts.get(settingKey));
      store.timeouts.set(
        settingKey,
        setTimeout(() => {
          store.timeouts.delete(settingKey);
          store.pendingValues.delete(settingKey);
          save()
            .catch((error) => {
              console.error(`[useDebouncedSettings] Error saving ${settingKey}:`, error);
            })
            .finally(() => {
              store.pendingKeys.delete(settingKey);
              setHasPendingChanges(store.pendingKeys.size > 0);
            });
        }, debounceMs)
      );
    },
    [debounceMs, store]
  );

  const flushAllPendingChanges = useCallback(async () => {
    const entries = [...store.pendingValues.entries()];
    for (const [settingKey, { save }] of entries) {
      clearTimeout(store.timeouts.get(settingKey));
      store.timeouts.delete(settingKey);
      store.pendingValues.delete(settingKey);

      try {
        await save();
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

    handleChange,

    flushAllPendingChanges,
    cleanup,
    hasPendingChanges,
  };
}

import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useState } from 'react';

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
  readHealthBodyMetrics: SETTINGS.readHealthBodyMetrics,
  writeHealthBodyMetrics: SETTINGS.writeHealthBodyMetrics,
  readHealthNutrition: SETTINGS.readHealthNutrition,
  writeHealthNutrition: SETTINGS.writeHealthNutrition,
  writeHealthWorkouts: SETTINGS.writeHealthWorkouts,
  anonymousBugReport: SettingsService.setAnonymousBugReport,
  enableGoogleGemini: SETTINGS.enableGoogleGemini,
  enableOpenAi: SETTINGS.enableOpenAi,
  enableClaude: SETTINGS.enableClaude,
  autoUpdateAiModels: SETTINGS.autoUpdateAiModels,
  enableLocalLlm: SETTINGS.enableLocalLlm,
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
  showFoodWeightUnits: SETTINGS.showFoodWeightUnits,
  showWeightPrediction: SETTINGS.showWeightPrediction,
  showDietBalance: SETTINGS.showDietBalance,
  showTrainingBalance: SETTINGS.showTrainingBalance,
  requireExportEncryption: SETTINGS.requireExportEncryption,
  disableMinimumCalories: SETTINGS.disableMinimumCalories,
  useBfForCalculations: SETTINGS.useBfForCalculations,
  intuitiveEatingMode: SETTINGS.intuitiveEatingMode,
  enableFastedDay: SETTINGS.enableFastedDay,
  includeFiberInCarbs: SETTINGS.includeFiberInCarbs,
  progressionMode: SettingsService.setProgressionMode,
  advancedDataManagement: SETTINGS.advancedDataManagement,
  bleGenerateChartPayload: SETTINGS.bleGenerateChartPayload,
  sensorAutoConnect: SETTINGS.sensorAutoConnect,
  nutritionLogHistoryDays: SettingsService.setNutritionLogHistoryDays,
  workoutHistoryDays: SettingsService.setWorkoutHistoryDays,
  aiImageQuality: SETTINGS.aiImageQuality,
  aiMealCameraFlow: SETTINGS.aiMealCameraFlow,
  promptLanguage: SETTINGS.promptLanguage,
  allInOneCamera: SETTINGS.allInOneCamera,
} satisfies {
  [K in keyof SettingsContextType]?:
    SettingDefinition<SettingsContextType[K]> | ((value: SettingsContextType[K]) => Promise<void>);
};

const createStore = () => ({
  pendingKeys: new Set<string>(),
  timeouts: new Map<string, ReturnType<typeof setTimeout>>(),
  pendingValues: new Map<string, PendingSave>(),
  generations: new Map<string, number>(),
});

type DebouncedKey = keyof typeof DEBOUNCED_SETTINGS;

const IMMEDIATE_SETTING_KEYS: ReadonlySet<DebouncedKey> = new Set(['anonymousBugReport']);

const typedSettings: {
  [K in DebouncedKey]:
    SettingDefinition<SettingsContextType[K]> | ((value: SettingsContextType[K]) => Promise<void>);
} = DEBOUNCED_SETTINGS;

export const DEBOUNCED_SETTING_KEYS = Object.keys(DEBOUNCED_SETTINGS) as DebouncedKey[];

type OptimisticValues = { [K in DebouncedKey]: SettingsContextType[K] };

export function useDebouncedSettings(debounceMs = 200) {
  const actualSettings = useSettings();

  const [store] = useState(createStore);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);

  const [localSettings, setLocalSettings] = useKeyedState<Record<string, SettingValue>>(
    (previous) => {
      const current = previous?.value ?? {};
      if (actualSettings.isLoading) {
        return current;
      }

      const keys: string[] =
        Object.keys(current).length === 0 ? DEBOUNCED_SETTING_KEYS : Object.keys(current);
      const next = { ...current };
      let changed = false;
      for (const key of keys) {
        if (store.pendingKeys.has(key)) {
          continue;
        }

        const dbVal = actualSettings[key as keyof typeof actualSettings] as SettingValue;
        if (dbVal !== undefined && current[key] !== dbVal) {
          next[key] = dbVal;
          changed = true;
        }
      }

      return changed ? next : current;
    },
    [actualSettings]
  );

  const handleChange = useCallback(
    <K extends DebouncedKey>(settingKey: K, newValue: SettingsContextType[K]) => {
      setLocalSettings((prev) => ({ ...prev, [settingKey]: newValue }));
      const generation = (store.generations.get(settingKey) ?? 0) + 1;
      store.generations.set(settingKey, generation);
      store.pendingKeys.add(settingKey);
      setHasPendingChanges(true);
      const setting = typedSettings[settingKey];
      const save = () =>
        typeof setting === 'function' ? setting(newValue) : SettingsService.set(setting, newValue);
      store.pendingValues.set(settingKey, { save });
      clearTimeout(store.timeouts.get(settingKey));
      const run = () => {
        store.timeouts.delete(settingKey);
        store.pendingValues.delete(settingKey);
        save()
          .catch((error) => {
            console.error(`[useDebouncedSettings] Error saving ${settingKey}:`, error);
          })
          .finally(() => {
            if (store.generations.get(settingKey) !== generation) {
              return;
            }

            store.pendingKeys.delete(settingKey);
            setHasPendingChanges(store.pendingKeys.size > 0);
          });
      };

      if (IMMEDIATE_SETTING_KEYS.has(settingKey)) {
        run();
        return;
      }

      store.timeouts.set(settingKey, setTimeout(run, debounceMs));
    },
    [debounceMs, setLocalSettings, store]
  );

  const flushAllPendingChanges = useCallback(async () => {
    const entries = [...store.pendingValues.entries()];
    for (const [settingKey, { save }] of entries) {
      const generation = store.generations.get(settingKey);
      clearTimeout(store.timeouts.get(settingKey));
      store.timeouts.delete(settingKey);
      store.pendingValues.delete(settingKey);

      try {
        await save();
      } catch (error) {
        console.error(`[useDebouncedSettings] Error flushing ${settingKey}:`, error);
      } finally {
        if (store.generations.get(settingKey) === generation) {
          store.pendingKeys.delete(settingKey);
          setHasPendingChanges(store.pendingKeys.size > 0);
        }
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

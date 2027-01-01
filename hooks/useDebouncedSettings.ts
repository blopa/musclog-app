import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useState } from 'react';

import { type SettingDefinition, type SettingName, SETTINGS } from '@/constants/settingDefinitions';
import type { SettingsContextType } from '@/context/SettingsContext';
import { SettingsService } from '@/database/services/SettingsService';

import { useSettings } from './useSettings';

type SettingValue = string | boolean | number;
type PendingSave = { save: () => Promise<void> };

const DEBOUNCED_SETTING_KEYS = [
  'connectHealthData',
  'readHealthData',
  'writeHealthData',
  'readHealthBodyMetrics',
  'writeHealthBodyMetrics',
  'readHealthNutrition',
  'writeHealthNutrition',
  'writeHealthWorkouts',
  'enableGoogleGemini',
  'enableOpenAi',
  'enableClaude',
  'autoUpdateAiModels',
  'enableLocalLlm',
  'dailyNutritionInsights',
  'workoutInsights',
  'notifications',
  'notificationsWorkoutReminders',
  'notificationsActiveWorkout',
  'notificationsNutritionOverview',
  'notificationsMenstrualCycle',
  'notificationsRestTimer',
  'notificationsWorkoutDuration',
  'useOcrBeforeAi',
  'useMusclogFreeTier',
  'sendFoundationFoodsToLlm',
  'thinkingLevel',
  'units',
  'foodSearchSource',
  'conversationContext',
  'language',
  'maxAiMemories',
  'alwaysAllowFoodEditing',
  'showFoodWeightUnits',
  'requireExportEncryption',
  'disableMinimumCalories',
  'useBfForCalculations',
  'enableFastedDay',
  'includeFiberInCarbs',
  'advancedDataManagement',
  'bleGenerateChartPayload',
  'sensorAutoConnect',
  'nutritionLogHistoryDays',
  'workoutHistoryDays',
  'aiImageQuality',
  'aiMealCameraFlow',
  'promptLanguage',
  'allInOneCamera',
] as const satisfies readonly (SettingName & keyof SettingsContextType)[];

const createStore = () => ({
  pendingKeys: new Set<string>(),
  timeouts: new Map<string, ReturnType<typeof setTimeout>>(),
  pendingValues: new Map<string, PendingSave>(),
  generations: new Map<string, number>(),
});

type DebouncedKey = (typeof DEBOUNCED_SETTING_KEYS)[number];

const definitions: { [K in DebouncedKey]: SettingDefinition<SettingsContextType[K]> } = SETTINGS;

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
        Object.keys(current).length === 0 ? [...DEBOUNCED_SETTING_KEYS] : Object.keys(current);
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
      const save = () => SettingsService.set(definitions[settingKey], newValue);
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

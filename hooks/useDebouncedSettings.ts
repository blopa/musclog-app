import { useKeyedState } from 'platework/src/hooks/useKeyedState';
import { useCallback, useState } from 'react';

import { type SettingDefinition, SETTINGS } from '@/constants/settingDefinitions';
import type { SettingsContextType } from '@/context/SettingsContext';
import type { RegisteredSettingName } from '@/context/settingsDefaults';
import { SettingsService } from '@/database/services/SettingsService';

import { useSettings } from './useSettings';

type SettingValue = string | boolean | number | null;
type PendingSave = { save: () => Promise<void> };

const createStore = () => ({
  pendingKeys: new Set<string>(),
  timeouts: new Map<string, ReturnType<typeof setTimeout>>(),
  pendingValues: new Map<string, PendingSave>(),
  generations: new Map<string, number>(),
});

type DebouncedKey = (RegisteredSettingName & keyof SettingsContextType) | 'showFoodWeightUnits';

const definitions: { [K in DebouncedKey]: SettingDefinition<SettingsContextType[K]> } = SETTINGS;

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

      const next = { ...current };
      let changed = false;
      for (const key of Object.keys(current)) {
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

  return {
    ...actualSettings,
    ...(localSettings as Partial<Pick<SettingsContextType, DebouncedKey>>),

    actualConnectHealthData: actualSettings.connectHealthData,
    actualReadHealthData: actualSettings.readHealthData,
    actualWriteHealthData: actualSettings.writeHealthData,

    handleChange,

    flushAllPendingChanges,
    cleanup,
    hasPendingChanges,
  };
}

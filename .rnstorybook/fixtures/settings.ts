import { type ReactNode, useSyncExternalStore } from 'react';

import type { SettingsContextType } from '@/context/SettingsContext';
import { DEFAULT_SETTINGS_STATE } from '@/context/settingsDefaults';

const defaults: SettingsContextType = {
  ...DEFAULT_SETTINGS_STATE,
  language: 'en-US',
  googleGeminiApiKey: '',
  openAiApiKey: '',
  claudeApiKey: '',
  localLlmApiKey: '',
  localLlmHeaders: '',
  units: 'metric',
  theme: 'kinetic-scope',
  anonymousBugReport: false,
  enableGoogleGemini: false,
  enableOpenAi: false,
  notifications: false,
  showFoodWeightUnits: true,
  isLoading: false,
  weightUnit: 'kg',
  heightUnit: 'cm',
  themePlated: true,
  themeBackground: true,
  showLoggy: true,
  animatedLoggy: true,
  isAiConfigured: false,
  isAiMealPhotoEnabled: false,
  aiProvider: null,
  aiProviderPriority: [],
  aiUsableProviders: [],
  homeActions: [],
  appLockScopes: [],
  appLockScopesPending: false,
};
let state = defaults;
const listeners = new Set<() => void>();
export function readPreviewSettings() {
  return state;
}

export function subscribePreviewSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPreviewSetting(key: string, value: unknown) {
  state = { ...state, [key]: value };
  if (key === 'units') {
    state = {
      ...state,
      weightUnit: value === 'imperial' ? 'lbs' : 'kg',
      heightUnit: value === 'imperial' ? 'in' : 'cm',
    };
  }

  listeners.forEach((listener) => listener());
}

export function useSettings() {
  return useSyncExternalStore(subscribePreviewSettings, readPreviewSettings, readPreviewSettings);
}

export const useSettingsContext = useSettings;
export function SettingsProvider({ children }: { children: ReactNode }) {
  return children;
}

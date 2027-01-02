import {
  defaultSettings,
  type SettingName,
  SETTINGS,
  type SettingValue,
} from '@/constants/settingDefinitions';

const UNREGISTERED_SETTINGS = [
  'showFoodWeightUnits',
  'googleGeminiApiKey',
  'openAiApiKey',
  'claudeApiKey',
  'localLlmApiKey',
  'localLlmHeaders',
  'aiConsentRecords',
  'cycleQuickLog',
  'cyclePinSuggested',
  'appLockScopes',
  'trainingBalanceExcludedGroups',
  'activeGymId',
  'coachCustomPersona',
  'voiceCommandTools',
  'workoutView',
  'reviewWeekday',
  'notificationsWeeklyReview',
  'weeklyReviewWelcomeSeen',
  'comebackState',
  'freshStartState',
  'yearReviewDismissedYear',
  'setupNudgesDismissed',
  'dayStartMinutes',
  'homeActions',
] as const satisfies readonly SettingName[];

export type RegisteredSettingName = Exclude<SettingName, (typeof UNREGISTERED_SETTINGS)[number]>;

export const REGISTERED_SETTINGS = (Object.keys(SETTINGS) as SettingName[]).filter(
  (name): name is RegisteredSettingName =>
    !(UNREGISTERED_SETTINGS as readonly SettingName[]).includes(name)
);

export type RegisteredSettings = { [K in RegisteredSettingName]: SettingValue<K> };

export type SettingsState = RegisteredSettings & {
  encryptedSecretsRaw: string;
  showFoodWeightUnits: boolean;
  cycleQuickLogRaw: string;
  appLockScopesRaw: string;
  activeGymId: string;
  homeActionsRaw: string;
  isLoading: boolean;
};

type NonPrimitiveFields<T> = {
  [K in keyof T]-?: T[K] extends boolean | number | string | null ? never : K;
}[keyof T];
const _settingsStateIsFlat: NonPrimitiveFields<SettingsState> extends never ? true : never = true;
void _settingsStateIsFlat;

export const DEFAULT_SETTINGS_STATE: SettingsState = {
  ...defaultSettings(REGISTERED_SETTINGS),
  encryptedSecretsRaw: '',
  showFoodWeightUnits: false,
  cycleQuickLogRaw: SETTINGS.cycleQuickLog.defaultValue,
  appLockScopesRaw: '',
  activeGymId: '',
  homeActionsRaw: '',
  isLoading: true,
};

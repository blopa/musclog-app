import { CYCLE_BACKUP_STATUS_KEY } from '@/constants/cycle';
import { ENCRYPTION_KEY, ENCRYPTION_KEY_SEEN } from '@/constants/database';
import {
  AI_MODEL_LIST_NEXT_CHECK_KEY,
  AI_MODEL_LIST_STORAGE_KEY,
  AI_ONBOARDING_DRAFT,
  CLOUD_STATE,
  COACH_REPLY_JOURNAL,
  COACH_RESTORED_COMPOSER,
  CRASH_REPORT_CONSENT_KEY,
  DIET_QUALITY_CACHE,
  HEALTHKIT_REQUESTED_READ_TYPE_IDS,
  INSTALL_THEME_KEY,
  LARGE_TEXT_READER_MODEL_DOWNLOAD_STATE,
  LOCAL_MODEL_DOWNLOAD_STATE,
  LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  PERSONALIZED_BODY_DRAFT,
  PREMIUM_DEVICE_STATE,
  REST_GAME_HIGHSCORE,
  REVIEW_PROMPT_STATE,
  SETTINGS_MIRROR_STORAGE_KEY,
  SPEECH_BASE_MODEL_DOWNLOAD_STATE,
  SPEECH_SETUP_PROMPT_SEEN,
  SPEECH_SMALL_MODEL_DOWNLOAD_STATE,
  SPEECH_TINY_MODEL_DOWNLOAD_STATE,
  SUPPORTER_DEVICE_STATE,
  TEMP_NUTRITION_PLAN,
  TEXT_READER_MODEL_DOWNLOAD_STATE,
  VOICE_BROWSER_NOTICE_ACCEPTED,
} from '@/constants/misc';
import { ENCRYPTED_SETTING_TYPES } from '@/constants/settingDefinitions';
import {
  AI_CONSENT_RECORDS_SETTING_TYPE,
  ENABLE_LOCAL_LLM_SETTING_TYPE,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  USE_HOSTED_AI_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
} from '@/constants/settings';

export const PRE_MIGRATION_BACKUPS_KEY = 'pre_migration_backups_v1';

export const ASYNC_STORAGE_EXCLUDED_KEYS = new Set([
  ENCRYPTION_KEY,
  PRE_MIGRATION_BACKUPS_KEY,
  ENCRYPTION_KEY_SEEN,
  TEMP_NUTRITION_PLAN,
  CYCLE_BACKUP_STATUS_KEY,
  SETTINGS_MIRROR_STORAGE_KEY,
  AI_ONBOARDING_DRAFT,
  PERSONALIZED_BODY_DRAFT,
  DIET_QUALITY_CACHE,
  CLOUD_STATE,
  COACH_REPLY_JOURNAL,
  COACH_RESTORED_COMPOSER,
  PREMIUM_DEVICE_STATE,
  CRASH_REPORT_CONSENT_KEY,
  AI_MODEL_LIST_STORAGE_KEY,
  AI_MODEL_LIST_NEXT_CHECK_KEY,
  REVIEW_PROMPT_STATE,
  REST_GAME_HIGHSCORE,
  LOCAL_MODEL_DOWNLOAD_STATE,
  LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  SPEECH_TINY_MODEL_DOWNLOAD_STATE,
  SPEECH_BASE_MODEL_DOWNLOAD_STATE,
  SPEECH_SMALL_MODEL_DOWNLOAD_STATE,
  TEXT_READER_MODEL_DOWNLOAD_STATE,
  LARGE_TEXT_READER_MODEL_DOWNLOAD_STATE,
  SPEECH_SETUP_PROMPT_SEEN,
  VOICE_BROWSER_NOTICE_ACCEPTED,
  SUPPORTER_DEVICE_STATE,
  INSTALL_THEME_KEY,
  HEALTHKIT_REQUESTED_READ_TYPE_IDS,
]);

export const ASYNC_STORAGE_NEVER_RESTORED_KEYS: ReadonlySet<string> = new Set([
  PRE_MIGRATION_BACKUPS_KEY,
  SUPPORTER_DEVICE_STATE,
  CLOUD_STATE,
]);

export const WEB_BACKUP_DATA_PREFIX = 'musclog_backup_data_';

export const WEB_BACKUP_INDEX_KEY = 'musclog_pre_migration_backups_v1';
export const WEB_BACKUP_DB_VERSION_KEY = 'musclog_last_db_version';

export function isWebBackupStorageKey(key: string): boolean {
  return (
    key === WEB_BACKUP_INDEX_KEY ||
    key === WEB_BACKUP_DB_VERSION_KEY ||
    key.startsWith(WEB_BACKUP_DATA_PREFIX)
  );
}

export const RESTORE_ORDER: string[] = [
  'muscles',
  'exercises',
  'users',
  'foods',
  'food_portions',
  'supplements',
  'ble_devices',
  'scale_readings',
  'gyms',
  'meals',
  'workout_templates',
  'workout_plans',
  'settings',
  'debug_dump',

  'schedules',
  'workout_plan_templates',
  'workout_template_exercises',
  'workout_template_sets',

  'exercise_muscles',
  'exercise_aliases',
  'exercise_restrictions',
  'exercise_user_settings',

  'food_aliases',
  'food_food_portions',
  'meal_food_portions',
  'meal_foods',
  'meal_subrecipes',
  'meal_prep_records',

  'nutrition_goals',
  'weekly_reviews',
  'nutrition_target_periods',
  'nutrition_checkins',
  'exercise_goals',
  'menstrual_cycles',
  'cycle_periods',
  'cycle_day_logs',
  'cycle_contexts',

  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'nutrition_logs',
  'nutrition_health_ownership',
  'fasted_days',
  'period_logs',
  'user_metrics',
  'user_metrics_notes',

  'chat_messages',

  'ai_custom_prompts',

  'saved_for_later_groups',
  'saved_for_later_items',

  'notes',
];

export const SETTINGS_EXCLUDED_TYPES = [
  ...ENCRYPTED_SETTING_TYPES,
  USE_HOSTED_AI_SETTING_TYPE,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  AI_CONSENT_RECORDS_SETTING_TYPE,
];

export const SETTINGS_FORCED_OFF_ON_RESTORE_TYPES: readonly string[] = [
  USE_HOSTED_AI_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
  ENABLE_LOCAL_LLM_SETTING_TYPE,
  AI_CONSENT_RECORDS_SETTING_TYPE,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
];

export function isRestoreForcedOffSetting(type: string): boolean {
  return SETTINGS_FORCED_OFF_ON_RESTORE_TYPES.includes(type);
}

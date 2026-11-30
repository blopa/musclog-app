import { CYCLE_BACKUP_STATUS_KEY } from '@/constants/cycle';
import { ENCRYPTION_KEY, ENCRYPTION_KEY_SEEN } from '@/constants/database';
import {
  AI_ONBOARDING_DRAFT,
  COACH_REPLY_JOURNAL,
  COACH_RESTORED_COMPOSER,
  CRASH_REPORT_CONSENT_KEY,
  LOCAL_MODEL_DOWNLOAD_STATE,
  LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  PERSONALIZED_BODY_DRAFT,
  PREMIUM_DEVICE_STATE,
  REVIEW_PROMPT_STATE,
  SETTINGS_MIRROR_STORAGE_KEY,
  SUPPORTER_DEVICE_STATE,
  TEMP_NUTRITION_PLAN,
  VOICE_BROWSER_NOTICE_ACCEPTED,
} from '@/constants/misc';
import {
  AI_CONSENT_RECORDS_SETTING_TYPE,
  CLAUDE_API_KEY_SETTING_TYPE,
  ENABLE_LOCAL_LLM_SETTING_TYPE,
  GOOGLE_GEMINI_API_KEY_SETTING_TYPE,
  OPENAI_API_KEY_SETTING_TYPE,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  USE_HOSTED_AI_SETTING_TYPE,
  USE_MUSCLOG_FREE_TIER_SETTING_TYPE,
} from '@/constants/settings';

/** AsyncStorage keys that must not be included in the backup (device-specific or session-only). */
export const ASYNC_STORAGE_EXCLUDED_KEYS = new Set([
  ENCRYPTION_KEY,
  ENCRYPTION_KEY_SEEN,
  TEMP_NUTRITION_PLAN,
  CYCLE_BACKUP_STATUS_KEY,
  // Rebuilt from the restored settings table; a carried-over copy could claim no lock is on.
  SETTINGS_MIRROR_STORAGE_KEY,
  // Encrypted with this device's key, so another install could not read them anyway, and an
  // unfinished onboarding conversation is not part of anyone's data.
  AI_ONBOARDING_DRAFT,
  PERSONALIZED_BODY_DRAFT,
  // A reply that was mid-stream, and a message waiting to be put back in the composer: both are
  // moments of one session, not data.
  COACH_REPLY_JOURNAL,
  COACH_RESTORED_COMPOSER,
  // Device-local Musclog Iron state: another device's copy would claim an enrollment its own
  // key never made.
  PREMIUM_DEVICE_STATE,
  // Per-device copy of the crash report switch, rebuilt from the settings table.
  CRASH_REPORT_CONSENT_KEY,
  // Device-local history of store-rating requests; another device's must not carry over.
  REVIEW_PROMPT_STATE,
  // Resume data of a model download on THIS device; meaningless anywhere else.
  LOCAL_MODEL_DOWNLOAD_STATE,
  // Same for the optional text model's and the voice router's downloads.
  LOCAL_TEXT_MODEL_DOWNLOAD_STATE,
  LOCAL_ROUTER_MODEL_DOWNLOAD_STATE,
  // Consent given in one browser: a restore elsewhere asks again.
  VOICE_BROWSER_NOTICE_ACCEPTED,
  // A supporter purchase belongs to a store account: another device finds it by restoring.
  SUPPORTER_DEVICE_STATE,
]);

/**
 * Keys a restore drops from the incoming file, so a hand-made or foreign backup cannot write them.
 * Being in `ASYNC_STORAGE_EXCLUDED_KEYS` only keeps them out of exports and spares the local value.
 */
export const ASYNC_STORAGE_NEVER_RESTORED_KEYS: ReadonlySet<string> = new Set([
  SUPPORTER_DEVICE_STATE,
]);

export const WEB_BACKUP_DATA_PREFIX = 'musclog_backup_data_';

/**
 * Web recovery-point bookkeeping. On web `AsyncStorage` is `window.localStorage`, so these
 * live in the same namespace as ordinary app state even though they are not app state — they
 * are the backups the user restores *from*. Every wipe path must skip them, or restoring a
 * backup deletes the safety net it just created (see `database/asyncStorageReset.ts`).
 */
export const WEB_BACKUP_INDEX_KEY = 'musclog_pre_migration_backups_v1';
export const WEB_BACKUP_DB_VERSION_KEY = 'musclog_last_db_version';

/** True for any key that stores a web recovery point or its bookkeeping. */
export function isWebBackupStorageKey(key: string): boolean {
  return (
    key === WEB_BACKUP_INDEX_KEY ||
    key === WEB_BACKUP_DB_VERSION_KEY ||
    key.startsWith(WEB_BACKUP_DATA_PREFIX)
  );
}

/**
 * AsyncStorage key prefixes that must not be included in the backup.
 *
 * `captureAsyncStorageDump` uses `isWebBackupStorageKey` instead, which also covers the
 * index and the version marker; this list stays only for callers that genuinely need the
 * prefix itself.
 */
export const ASYNC_STORAGE_EXCLUDED_PREFIXES = [WEB_BACKUP_DATA_PREFIX];

/** Table names in dependency order for restore (parents before children). */
export const RESTORE_ORDER: string[] = [
  // Independent master tables
  'muscles',
  'exercises',
  'users',
  'foods',
  'food_portions',
  'supplements',
  'ble_devices',
  'gyms',
  'meals',
  'workout_templates',
  'workout_plans',
  'settings',
  'debug_dump',

  // Template-dependent tables
  'schedules',
  'workout_plan_templates',
  'workout_template_exercises',
  'workout_template_sets',

  // Exercise junction tables
  'exercise_muscles',
  'exercise_aliases',
  'exercise_restrictions',
  'exercise_user_settings',

  // Food/Meal junction tables
  'food_food_portions',
  'meal_food_portions',
  'meal_foods',

  // Goal and tracking tables
  'nutrition_goals',
  'weekly_reviews',
  'nutrition_target_periods',
  'nutrition_checkins',
  'exercise_goals',
  'menstrual_cycles',
  'cycle_periods',
  'cycle_day_logs',
  'cycle_contexts',

  // Log tables (depend on templates and master data)
  'workout_logs',
  'workout_log_exercises',
  'workout_log_sets',
  'nutrition_logs',
  'nutrition_health_ownership',
  'fasted_days',
  'period_logs',
  'user_metrics',
  'user_metrics_notes',

  // Chat messages (independent)
  'chat_messages',

  // AI custom prompts (independent)
  'ai_custom_prompts',

  // Saved for later (independent)
  'saved_for_later_groups',
  'saved_for_later_items',

  // Scratchpad notes (independent)
  'notes',
];

export const SETTINGS_EXCLUDED_TYPES = [
  GOOGLE_GEMINI_API_KEY_SETTING_TYPE,
  OPENAI_API_KEY_SETTING_TYPE,
  CLAUDE_API_KEY_SETTING_TYPE,
  USE_HOSTED_AI_SETTING_TYPE,
  PREMIUM_CONSENT_VERSION_SETTING_TYPE,
  // The proof that the person agreed, never something to copy from another device.
  AI_CONSENT_RECORDS_SETTING_TYPE,
];

/**
 * Settings a restore never takes from the file, whatever value the file carries. Each one either
 * sends data off the phone or is the record that the person agreed to that. A hand-made or foreign
 * backup could otherwise switch one on with no consent behind it, so the restored device starts
 * with the default (off, or no record) and the person is asked again.
 */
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

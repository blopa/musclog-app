import projectLinks from './projectLinks.json';

export const ONBOARDING_COMPLETED = 'onboardingCompleted';
export const ONBOARDING_VERSION = 'onboardingVersion';
export const CURRENT_ONBOARDING_VERSION = '1.0.0';
export const ONBOARDING_CURRENT_STEP = 'onboardingCurrentStep';

export const TEMP_NUTRITION_PLAN = 'tempNutritionPlan';

export const SETTINGS_MIRROR_STORAGE_KEY = 'musclog_settings_mirror';

export const QUICK_SETUP_DATA = 'quickSetupData';

export const PERSONALIZED_SETUP_DATA = 'personalizedSetupData';

export const AI_ONBOARDING_DRAFT = 'aiOnboardingDraft';

export const PERSONALIZED_BODY_DRAFT = 'personalizedBodyDraft';

export const DIET_QUALITY_CACHE = 'dietQualityCache';

export const FORM_DRAFT_KEY_PREFIX = 'formDraft.';

export const CURRENT_USER_SYNC_ID = 'currentUserSyncId';

export const UNREAD_CHAT_MESSAGES_COUNT = 'unreadChatMessages';

export const COACH_REPLY_JOURNAL = 'coachReplyJournal';
export const CLOUD_STATE = 'cloudState';

export const LOCAL_MODEL_DOWNLOAD_STATE = 'localModelDownloadState';
export const LOCAL_TEXT_MODEL_DOWNLOAD_STATE = 'localTextModelDownloadState';
export const LOCAL_ROUTER_MODEL_DOWNLOAD_STATE = 'localRouterModelDownloadState';
export const TEXT_READER_MODEL_DOWNLOAD_STATE = 'textReaderModelDownloadState';
export const LARGE_TEXT_READER_MODEL_DOWNLOAD_STATE = 'largeTextReaderModelDownloadState';
export const SPEECH_TINY_MODEL_DOWNLOAD_STATE = 'speechTinyModelDownloadState';
export const SPEECH_BASE_MODEL_DOWNLOAD_STATE = 'speechBaseModelDownloadState';
export const SPEECH_SMALL_MODEL_DOWNLOAD_STATE = 'speechSmallModelDownloadState';
export const SPEECH_SETUP_PROMPT_SEEN = 'speechSetupPromptSeen';
export const VOICE_BROWSER_NOTICE_ACCEPTED = 'voiceBrowserNoticeAccepted';

export const COACH_RESTORED_COMPOSER = 'coachRestoredComposer';

export const AI_MODEL_LIST_STORAGE_KEY = 'aiModelList';
export const AI_MODEL_LIST_NEXT_CHECK_KEY = 'aiModelListNextCheck';
export const CRASH_REPORT_CONSENT_KEY = 'crashReportConsent';

export const MACRO_STREAK_STATE = 'macroStreakState';

export const MACRO_STREAK_BEST = 'macroStreakBest';

export const HEALTHKIT_REQUESTED_READ_TYPE_IDS = 'healthkit_requested_read_type_ids';

export const REST_GAME_HIGHSCORE = 'restGameHighscore';

export const SUPPORT_PROJECT_DONATION_URL = 'https://musclog.app/donate';

export const GITHUB_REPO_URL: string = projectLinks.githubRepoUrl;
export const GITHUB_LICENSE_URL = `${GITHUB_REPO_URL}/blob/main/LICENSE`;
export const SUPPORT_EMAIL: string = projectLinks.supportEmail;
export const SUPPORT_MAILTO_URL = `mailto:${SUPPORT_EMAIL}`;
export const DISCORD_INVITE_URL: string | null = projectLinks.discordInviteUrl;
export const WELLBEING_SUPPORT_URL: string = projectLinks.wellbeingSupportUrl;

export const TRAINING_SETUP_DATA = 'trainingSetupData';

export const HEALTH_CONNECT_PROMPT_PENDING = 'healthConnectPromptPending';

export const HEALTH_CONNECT_PERMISSION_DISMISSALS = 'healthConnectPermissionDismissals';

export const REVIEW_PROMPT_STATE = 'reviewPromptState';

export const PREMIUM_DEVICE_STATE = 'premiumDeviceState';

export const SUPPORTER_DEVICE_STATE = 'supporterDeviceState';

export const INSTALL_THEME_KEY = 'musclog_install_theme';

export const WORKOUT_FIRST_TIP_SEEN = 'workoutFirstTipSeen';

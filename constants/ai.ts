export const AI_MODEL_LIST_REVISION = 2026122701;

// Documentation: https://ai.google.dev/gemini-api/docs/models
// Shutdown dates: https://ai.google.dev/gemini-api/docs/deprecations
// Anything a user has stored that is not listed here is replaced by the default (see
// `utils/aiModels.ts`), so removing a model from this list retires it for everyone.
// Carbon and Neon need a paid-tier key, so the default has to work on a free-tier one.
export const GEMINI_MODELS = {
  GEMINI_4_CARBON: { model: 'gemini-4-carbon', value: 'gemini-4-carbon' },
  GEMINI_4_NEON: { model: 'gemini-4-neon', value: 'gemini-4-neon' },
  GEMINI_4_HYDROGEN: { model: 'gemini-4-hydrogen', value: 'gemini-4-hydrogen' },

  GEMINI_3_5_FLASH_LITE: { model: 'gemini-3.5-flash-lite', value: 'gemini-3.5-flash-lite' },
} as const;

export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS.GEMINI_4_HYDROGEN.value;

// https://developers.openai.com/api/docs/models
// Shutdown dates: https://developers.openai.com/api/docs/deprecations
export const OPENAI_MODELS = {
  GPT_6_3_ASTRA: { model: 'gpt-6.3-astra', value: 'gpt-6.3-astra' },
  GPT_6_2_SOL: { model: 'gpt-6.2-sol', value: 'gpt-6.2-sol' },
  GPT_6_1_TERRA: { model: 'gpt-6.1-terra', value: 'gpt-6.1-terra' },
  GPT_6_LUNA: { model: 'gpt-6-luna', value: 'gpt-6-luna' },
} as const;

export const DEFAULT_OPENAI_MODEL = OPENAI_MODELS.GPT_6_LUNA.value;

// https://platform.claude.com/docs/en/about-claude/models/overview
// Every model listed supports vision and structured outputs. Anything a user has stored that is not
// listed is replaced by the default (see `utils/aiModels.ts`), so removing one retires it.
export const CLAUDE_MODELS = {
  CLAUDE_OPUS_5_5: { model: 'claude-opus-5-5', value: 'claude-opus-5-5' },
  CLAUDE_SONNET_5_5: { model: 'claude-sonnet-5-5', value: 'claude-sonnet-5-5' },
  CLAUDE_HAIKU_5_5: { model: 'claude-haiku-5-5', value: 'claude-haiku-5-5' },
} as const;

export const DEFAULT_CLAUDE_MODEL = CLAUDE_MODELS.CLAUDE_OPUS_5_5.value;

export const AI_PROVIDER_KINDS = [
  'hosted',
  'gateway',
  'on-device',
  'local',
  'gemini',
  'openai',
  'claude',
] as const;
export type AiProviderKind = (typeof AI_PROVIDER_KINDS)[number];

export const AI_PROVIDER_STRENGTH: Record<AiProviderKind, 'strong' | 'basic'> = {
  hosted: 'strong',
  gateway: 'strong',
  gemini: 'strong',
  openai: 'strong',
  claude: 'strong',
  'on-device': 'basic',
  local: 'basic',
};

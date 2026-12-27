import { randomUUID } from 'expo-crypto';

import { type AiEffort, type ReasoningEffortValue, reasoningEffortValue } from './aiEffort';
import type { CoachAIConfig, CoachAIProvider } from './coachAI';
import {
  hostedGrantError,
  isRetryableHostedError,
  noteHostedError,
  toHostedAiError,
} from './hostedAiError';
import type { RetryDecision, RetryState } from './llmRetryTypes';
import { ON_DEVICE_CONTEXT_CHARS } from './onDeviceEngine';
import { setHostedSignal } from './premium/hostedSignal';
import { whileHostedBackingOff } from './premium/hostedWait';
import type { NativeVoiceModel } from './voiceCommand/types';

export type ChatPenalties = { frequency_penalty: number; presence_penalty: number };

export type ProviderPolicy = {
  contextChars?: number;
  omitsFoundationFoods?: boolean;
  skipsSavedItemRequests?: boolean;
  reviewsShortPeriods?: boolean;
  requestHeaders?: (config: CoachAIConfig) => Record<string, string>;
  assertUsable?: (config: CoachAIConfig) => void;
  classifyFailure?: (
    operation: string,
    error: unknown,
    state: RetryState,
    options: { hasStreamed: boolean; delayMs: number | undefined }
  ) => RetryDecision | null;
  onSuccess?: () => void;
  backOff?: (wait: () => Promise<void>) => Promise<void>;
  retriesTransientFailures?: boolean;
  reasoningEffort?: (effort: AiEffort) => Promise<ReasoningEffortValue | undefined>;
  chatSampling?: ChatPenalties;
  maxChatHistoryTurns?: number;
  compactWorkoutCards?: boolean;
  skipsChatReview?: boolean;
  regeneratesCopiedChatReply?: boolean;
  skipsInsightFactCheck?: boolean;
  nativeToolCalls?: boolean;
  nativeVoiceModel?: NativeVoiceModel;
  maxVoiceTools?: number;
  routesVoiceWithRouter?: boolean;
  answersPainWithFixedReply?: boolean;
  structuredReplies?: 'enforced' | 'repaired';
  keepsPartialStructuredReply?: boolean;
  skipsMealFirstLook?: boolean;
  estimatesFoodsFromLabels?: boolean;
  cannotEstimateNutrients?: boolean;
  estimatesNutrientsFromNames?: boolean;
  structuredFailureIsNoAnswer?: boolean;
  runsSamplesSequentially?: boolean;
  prepareImage?: (
    base64: string,
    mimeType: string,
    count?: number
  ) => Promise<{ base64: string; mimeType: string }>;
};

const HOSTED_POLICY: ProviderPolicy = {
  requestHeaders: (config) => ({
    'Idempotency-Key': randomUUID(),
    ...(config.hostedConsentVersion === undefined
      ? {}
      : { 'X-Musclog-Consent-Version': String(config.hostedConsentVersion) }),
  }),
  assertUsable: (config) => {
    if (!config.hostedGrantFailure) {
      return;
    }

    const grantError = hostedGrantError(config.hostedGrantFailure);
    noteHostedError(grantError);
    throw grantError;
  },
  classifyFailure: (operation, error, state, { hasStreamed, delayMs }) => {
    const hosted = toHostedAiError(error);
    if (!hosted) {
      return null;
    }

    noteHostedError(hosted);
    if (!isRetryableHostedError(hosted) || hasStreamed || delayMs === undefined) {
      return { error: hosted };
    }

    return {
      delayMs,
      spends: 'attempt',
      log: `[coachAI] ${operation} hosted ${hosted.hostedKind}; retrying in ${delayMs}ms with the same idempotency key`,
    };
  },
  onSuccess: () => setHostedSignal('ok'),
  backOff: (wait) => whileHostedBackingOff(wait),
  retriesTransientFailures: false,
  structuredReplies: 'enforced',
  reasoningEffort: async (effort) => {
    try {
      const {
        fetchPremiumConfig,
        // eslint-disable-next-line @typescript-eslint/no-require-imports
      }: typeof import('@/services/premium/premiumService') = require('@/services/premium/premiumService');
      const result = await fetchPremiumConfig();

      return result.ok && result.value.reasoningEffort ? reasoningEffortValue(effort) : undefined;
    } catch {
      return undefined;
    }
  },
  prepareImage: (base64, mimeType, count) => {
    const {
      prepareHostedImage,
      // eslint-disable-next-line @typescript-eslint/no-require-imports
    }: typeof import('@/utils/hostedImage') = require('@/utils/hostedImage');

    return prepareHostedImage(base64, mimeType, count);
  },
};

const OPENAI_POLICY: ProviderPolicy = {
  reasoningEffort: async (effort) => reasoningEffortValue(effort),
  structuredReplies: 'enforced',
};

/** Gemini and Claude enforce the schema server-side and say why a reply stopped. */
const GEMINI_POLICY: ProviderPolicy = { structuredReplies: 'enforced' };
const CLAUDE_POLICY: ProviderPolicy = { structuredReplies: 'enforced' };

const BASE_MODEL_VOICE_TOOLS = 3;
const SMALL_MODEL_VOICE_TOOLS = 5;

const SMALL_MODEL_POLICY: ProviderPolicy = {
  maxChatHistoryTurns: 6,
  compactWorkoutCards: true,
  structuredReplies: 'repaired',
  runsSamplesSequentially: true,
  maxVoiceTools: SMALL_MODEL_VOICE_TOOLS,
};

const ON_DEVICE_CAPABILITIES: ProviderPolicy = {
  omitsFoundationFoods: true,
  skipsSavedItemRequests: true,
  skipsMealFirstLook: true,
  estimatesFoodsFromLabels: true,
  cannotEstimateNutrients: true,
  structuredFailureIsNoAnswer: true,
  skipsChatReview: true,
  reviewsShortPeriods: true,
};

const GGUF_ON_DEVICE_POLICY: ProviderPolicy = {
  ...SMALL_MODEL_POLICY,
  ...ON_DEVICE_CAPABILITIES,
  contextChars: ON_DEVICE_CONTEXT_CHARS.gguf,
  regeneratesCopiedChatReply: true,
  skipsInsightFactCheck: true,
  nativeToolCalls: true,
};

const GGUF_BASE_MODEL_POLICY: ProviderPolicy = {
  ...GGUF_ON_DEVICE_POLICY,
  answersPainWithFixedReply: true,
  maxVoiceTools: BASE_MODEL_VOICE_TOOLS,
};

const GGUF_TEXT_MODEL_POLICY: ProviderPolicy = {
  ...GGUF_ON_DEVICE_POLICY,
  nativeVoiceModel: 'text',
  cannotEstimateNutrients: false,
  estimatesNutrientsFromNames: true,
};

const LOCAL_SERVER_POLICY: ProviderPolicy = {
  ...SMALL_MODEL_POLICY,
  contextChars: 16000,
  chatSampling: { frequency_penalty: 0.4, presence_penalty: 0.4 },
  keepsPartialStructuredReply: true,
};

/**
 * Apple's on-device model: the same short history, but its engine takes no sampling fields and the
 * OS enforces its guided generation.
 */
const APPLE_ON_DEVICE_POLICY: ProviderPolicy = {
  contextChars: ON_DEVICE_CONTEXT_CHARS.apple,
  maxChatHistoryTurns: SMALL_MODEL_POLICY.maxChatHistoryTurns,
  compactWorkoutCards: SMALL_MODEL_POLICY.compactWorkoutCards,
  runsSamplesSequentially: true,
  maxVoiceTools: SMALL_MODEL_VOICE_TOOLS,
  ...ON_DEVICE_CAPABILITIES,
};

const PROVIDER_POLICIES: Partial<Record<CoachAIProvider, ProviderPolicy>> = {
  hosted: HOSTED_POLICY,
  openai: OPENAI_POLICY,
  gemini: GEMINI_POLICY,
  claude: CLAUDE_POLICY,
  local: LOCAL_SERVER_POLICY,
};

export function providerPolicyFor(
  config: Pick<CoachAIConfig, 'provider' | 'engine' | 'textModel' | 'voiceRouter'>
): ProviderPolicy {
  if (config.provider === 'on-device') {
    if (config.engine !== 'gguf') {
      return APPLE_ON_DEVICE_POLICY;
    }

    const policy = config.textModel ? GGUF_TEXT_MODEL_POLICY : GGUF_BASE_MODEL_POLICY;

    return config.voiceRouter ? { ...policy, routesVoiceWithRouter: true } : policy;
  }

  return PROVIDER_POLICIES[config.provider] ?? {};
}

export function voiceToolLimit(policy: ProviderPolicy): number | undefined {
  return policy.routesVoiceWithRouter ? undefined : policy.maxVoiceTools;
}

const LARGE_CONTEXT_CHARS = 64000;

export function contextCharsFor(
  config: Pick<CoachAIConfig, 'provider' | 'engine' | 'textModel'>
): number {
  return providerPolicyFor(config).contextChars ?? LARGE_CONTEXT_CHARS;
}

import type { CoachAIProvider } from './coachAI';

export const THINKING_LEVELS = ['off', 'medium', 'high', 'tokenmaxxing'] as const;
export type ThinkingLevel = (typeof THINKING_LEVELS)[number];

export const DEFAULT_THINKING_LEVEL: ThinkingLevel = 'off';

export function parseThinkingLevel(raw: string | null | undefined): ThinkingLevel {
  if (raw === 'true') {
    return 'medium';
  }

  return (THINKING_LEVELS as readonly string[]).includes(raw ?? '')
    ? (raw as ThinkingLevel)
    : DEFAULT_THINKING_LEVEL;
}

export function thinkingLevelRank(level: ThinkingLevel): number {
  return THINKING_LEVELS.indexOf(level);
}

export const BACKGROUND_THINKING_CEILING: ThinkingLevel = 'medium';

export function providerAllowsThinking(provider: CoachAIProvider | null): boolean {
  return provider === null ? true : (PROVIDER_THINKING[provider]?.allowsThinking ?? true);
}

const PROVIDER_THINKING: Partial<
  Record<CoachAIProvider, { allowsThinking?: boolean; meteredThinkingNotes?: boolean }>
> = {
  gateway: { allowsThinking: false },
  hosted: { meteredThinkingNotes: true },
};

export function effectiveThinkingLevel(
  stored: ThinkingLevel,
  config: { provider: CoachAIProvider; background?: boolean }
): ThinkingLevel {
  if (!providerAllowsThinking(config.provider)) {
    return 'off';
  }

  if (
    config.background &&
    thinkingLevelRank(stored) > thinkingLevelRank(BACKGROUND_THINKING_CEILING)
  ) {
    return BACKGROUND_THINKING_CEILING;
  }

  return stored;
}

export type ThinkingPipeline = {
  verifiedMeal: boolean;
  reviewRounds: number;
  samples: number;
  extractionSamples: number;
  chatReview: boolean;
  mealLooks: { looks: number; samplesPerLook: number } | null;
  earlyExit: boolean;
};

export const THINKING_PIPELINE: Record<ThinkingLevel, ThinkingPipeline> = {
  off: {
    extractionSamples: 1,
    verifiedMeal: false,
    reviewRounds: 0,
    samples: 1,
    chatReview: false,
    mealLooks: null,
    earlyExit: false,
  },
  medium: {
    extractionSamples: 1,
    verifiedMeal: true,
    reviewRounds: 0,
    samples: 1,
    chatReview: false,
    mealLooks: null,
    earlyExit: false,
  },
  high: {
    extractionSamples: 2,
    verifiedMeal: true,
    reviewRounds: 1,
    samples: 1,
    chatReview: false,
    mealLooks: null,
    earlyExit: false,
  },
  tokenmaxxing: {
    extractionSamples: 3,
    verifiedMeal: true,
    reviewRounds: 2,
    samples: 3,
    chatReview: true,
    mealLooks: { looks: 2, samplesPerLook: 2 },
    earlyExit: true,
  },
};

export const EXTRACTION_FIRST_READINGS = 2;

export function extractionSamples(level: ThinkingLevel): number {
  return THINKING_PIPELINE[level].extractionSamples;
}

export type ThinkingLevelChangeGate = 'none' | 'note' | 'noteAndAuth';

export function thinkingLevelChangeGate(
  from: ThinkingLevel,
  to: ThinkingLevel,
  provider: CoachAIProvider | null
): ThinkingLevelChangeGate {
  if (
    provider === null ||
    !PROVIDER_THINKING[provider]?.meteredThinkingNotes ||
    thinkingLevelRank(to) <= thinkingLevelRank(from)
  ) {
    return 'none';
  }

  if (to === 'tokenmaxxing') {
    return 'noteAndAuth';
  }

  return to === 'high' ? 'note' : 'none';
}

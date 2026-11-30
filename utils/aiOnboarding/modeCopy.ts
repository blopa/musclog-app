import type { AiSetupMode } from '@/utils/onboardingRoutes';

export const AI_SETUP_COPY = {
  onboarding: {
    hubTitleKey: 'aiOnboarding.hub.title',
    hubIntroKey: 'aiOnboarding.hub.intro',
    reviewIntroKey: 'aiOnboarding.review.intro',
    applyKey: 'aiOnboarding.review.applyOnboarding',
    exitKey: 'aiOnboarding.common.backToGuided',
  },
  profile: {
    hubTitleKey: 'aiOnboarding.hub.profileTitle',
    hubIntroKey: 'aiOnboarding.hub.profileIntro',
    reviewIntroKey: 'aiOnboarding.review.profileIntro',
    applyKey: 'aiOnboarding.review.applyProfile',
    exitKey: 'aiOnboarding.common.editManually',
  },
} as const satisfies Record<
  AiSetupMode,
  {
    hubTitleKey: string;
    hubIntroKey: string;
    reviewIntroKey: string;
    applyKey: string;
    exitKey: string;
  }
>;

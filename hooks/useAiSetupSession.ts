import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { AI_SETUP_COPY } from '@/utils/aiOnboarding/modeCopy';
import {
  aiSetupRoute,
  type AiSetupScreen,
  resolveAiSetupMode,
  toHref,
} from '@/utils/onboardingRoutes';

import { useAiGuidedExit } from './useAiGuidedExit';
import { useAiOnboardingDraft } from './useAiOnboardingDraft';

export function useAiSetupSession() {
  const router = useRouter();
  const mode = resolveAiSetupMode(useLocalSearchParams<{ mode?: string }>().mode);
  const draftApi = useAiOnboardingDraft(mode);
  const goGuided = useAiGuidedExit(mode, draftApi);

  const go = useCallback(
    (screen: AiSetupScreen, params?: Record<string, string>) => {
      router.navigate(toHref(aiSetupRoute(screen, mode, params)));
    },
    [router, mode]
  );

  return { mode, isProfile: mode === 'profile', copy: AI_SETUP_COPY[mode], draftApi, goGuided, go };
}

export type AiSetupSession = ReturnType<typeof useAiSetupSession>;

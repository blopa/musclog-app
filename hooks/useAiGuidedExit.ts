import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { stageAnswersForGuided } from '@/services/onboardingAnswersApply';
import type { AiOnboardingMode } from '@/utils/aiOnboarding/draftStorage';
import { handleError } from '@/utils/handleError';
import { PROFILE_ROUTE } from '@/utils/onboardingRoutes';

import type { AiOnboardingDraftApi } from './useAiOnboardingDraft';

export const GUIDED_START_ROUTE = '/app/onboarding/personalized-preferences';

export function useAiGuidedExit(
  mode: AiOnboardingMode,
  draftApi: Pick<AiOnboardingDraftApi, 'draft' | 'hasSaved' | 'discard'>
): () => Promise<void> {
  const router = useRouter();
  const { draft, hasSaved, discard } = draftApi;

  return useCallback(async () => {
    if (mode === 'profile') {
      router.replace(PROFILE_ROUTE as never);
      return;
    }

    try {
      if (draft && (hasSaved || Object.keys(draft.answers).length > 0 || draft.skipMusclogApi)) {
        await stageAnswersForGuided(draft.answers, { skipMusclogApi: draft.skipMusclogApi });
        discard();
      }
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/no-floating-promises
      handleError(error, 'useAiGuidedExit');
    }

    router.replace(GUIDED_START_ROUTE as never);
  }, [mode, draft, hasSaved, discard, router]);
}

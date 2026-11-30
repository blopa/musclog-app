import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type MealEstimateReview,
  mealEstimateReview,
} from '@/components/camera/mealEstimateReview';
import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { trackMealFromVoice } from '@/utils/coachMealEstimate';
import { mealEstimateProgressLine } from '@/utils/mealEstimateProgress';

type Submission = {
  transcript: string;
  onEstimate: (review: MealEstimateReview) => void;
  onError: (message: string) => void;
  onFailure?: () => void;
};

export function useMealTextEstimate({ run, setProgress }: CameraAiProcessing) {
  const { t } = useTranslation();

  return useCallback(
    async ({ transcript, onEstimate, onError, onFailure }: Submission) => {
      await run({
        timerName: 'Voice.aiMealText',
        logLabel: 'Error estimating a spoken meal',
        onError,
        onFinish: (outcome) => {
          if (outcome !== 'done') {
            onFailure?.();
          }
        },
        task: async ({ signal, config }) => {
          const result = await trackMealFromVoice(
            { ...config, redactDump: true },
            transcript,
            (progress) => setProgress(mealEstimateProgressLine(progress))
          );
          if (signal.aborted) {
            return null;
          }

          const review = mealEstimateReview(result, { fallback: t('meals.customMeal') });
          if (!review) {
            return t('food.aiCamera.aiAnalysisFailed');
          }

          onEstimate(review);

          return null;
        },
      });
    },
    [run, setProgress, t]
  );
}

import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type MealEstimateReview,
  mealEstimateReview,
} from '@/components/camera/mealEstimateReview';
import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { estimateNutritionFromPhoto } from '@/utils/coachMealEstimate';
import { mealEstimateProgressLine } from '@/utils/mealEstimateProgress';
import type { MealPhotoContext } from '@/utils/mealPhotoContext';
import { readMealPhotosAsBase64 } from '@/utils/mealPhotoFiles';

export type MealReview = MealEstimateReview & {
  photoUri: string;
};

type Submission = {
  photos: string[];
  context?: MealPhotoContext;
  name?: string;
  onEstimate: (review: MealReview) => void;
  onError: (message: string) => void;
  onFailure?: () => void;
};

export function useMealPhotoEstimate({ run, setProgress }: CameraAiProcessing) {
  const { t } = useTranslation();

  return useCallback(
    async ({ photos, context, name, onEstimate, onError, onFailure }: Submission) => {
      if (photos.length === 0) {
        return;
      }

      await run({
        timerName: 'SmartCamera.aiMealPhotos',
        logLabel: 'Error estimating meal photos',
        onError,
        onFinish: (outcome) => {
          if (outcome !== 'done') {
            onFailure?.();
          }
        },
        task: async ({ signal, config, timer }) => {
          const images = await readMealPhotosAsBase64(photos);

          timer.mark('images-read');
          if (signal.aborted) {
            return null;
          }

          const result = await estimateNutritionFromPhoto(
            config,
            images,
            context,
            (progress) => setProgress(mealEstimateProgressLine(progress)),
            { matchSaved: true }
          );
          timer.mark('request');
          if (signal.aborted) {
            return null;
          }

          const review = mealEstimateReview(result, { name, fallback: t('meals.customMeal') });
          if (!review) {
            return t('food.aiCamera.aiAnalysisFailed');
          }

          onEstimate({ ...review, photoUri: photos[0] });

          return null;
        },
      });
    },
    [run, setProgress, t]
  );
}

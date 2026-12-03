import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useCameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { type MealReview, useMealPhotoEstimate } from '@/components/camera/useMealPhotoEstimate';
import type { LogMealData } from '@/components/modals/LogMealModal';
import type { CameraMode } from '@/constants/camera';
import { useMealPhotoLimit } from '@/hooks/useMealPhotoLimit';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';
import { mealPhotoContextFromDraft } from '@/utils/mealPhotoContext';
import {
  EMPTY_MEAL_PHOTO_DRAFT,
  mealCameraControls,
  type MealPhotoDraftAction,
  mealPhotoDraftReducer,
} from '@/utils/mealPhotoDraft';

export type PhotoNote = { description: string; tags: string[] };

const EMPTY_NOTE: PhotoNote = { description: '', tags: [] };

export function useMealCameraSession({
  visible,
  cameraMode,
}: {
  visible: boolean;
  cameraMode: CameraMode;
}) {
  const { t } = useTranslation();
  const { aiMealCameraFlow, aiProvider } = useSettings();
  const detailed = aiMealCameraFlow === 'detailed';
  const isMealPhotoMode = cameraMode === 'ai-meal-photo';

  const ai = useCameraAiProcessing();
  const estimate = useMealPhotoEstimate(ai);
  const photoLimit = useMealPhotoLimit(visible && detailed, aiProvider);

  const [draft, setDraft] = useSubModalState(visible, EMPTY_MEAL_PHOTO_DRAFT);
  const dispatch = useCallback(
    (action: MealPhotoDraftAction) => setDraft((current) => mealPhotoDraftReducer(current, action)),
    [setDraft]
  );
  const [isSheetVisible, setIsSheetVisible] = useSubModalVisibility(visible);
  const [error, setError] = useSubModalState<string | null>(visible, null);
  const [review, setReview] = useSubModalState<MealReview | null>(visible, null);
  const [note, setNote] = useState<PhotoNote | null>(null);
  const [typedNote, setTypedNote] = useState<PhotoNote>(EMPTY_NOTE);

  const { abandon } = ai;
  useEffect(() => {
    if (!visible) {
      abandon();
    }
  }, [visible, abandon]);

  const controls = mealCameraControls({
    detailedFlow: detailed,
    isMealPhotoMode,
    draft,
    limit: photoLimit,
  });

  const openSheet = useCallback(() => setIsSheetVisible(true), [setIsSheetVisible]);
  const hideSheet = useCallback(() => setIsSheetVisible(false), [setIsSheetVisible]);
  const clearError = useCallback(() => setError(null), [setError]);

  const showReview = useCallback(
    (next: MealReview) => {
      setReview(next);
      dispatch({ type: 'reset' });
    },
    [dispatch, setReview]
  );

  const takePhoto = useCallback(
    async (uri: string) => {
      setError(null);
      if (detailed) {
        dispatch({ type: 'addPhoto', uri, limit: photoLimit });
        setIsSheetVisible(true);

        return;
      }

      await estimate({
        photos: [uri],
        context: note ?? undefined,
        onEstimate: showReview,
        onError: setError,
      });
    },
    [detailed, photoLimit, note, estimate, showReview, dispatch, setError, setIsSheetVisible]
  );

  const estimateDraft = () => {
    if (ai.isBusy() || draft.photos.length === 0) {
      return;
    }

    setError(null);
    setIsSheetVisible(false);
    void estimate({
      photos: draft.photos,
      context: mealPhotoContextFromDraft(draft),
      name: draft.name,
      onEstimate: showReview,
      onError: setError,
      onFailure: openSheet,
    });
  };

  const discardDraft = () => {
    setIsSheetVisible(false);
    dispatch({ type: 'reset' });
    setError(null);
  };

  const applyNote = useCallback((next: PhotoNote) => {
    setNote(next);
    setTypedNote(next);
  }, []);

  const dismissReview = useCallback(() => setReview(null), [setReview]);

  const logReview = useCallback(
    async ({ date, time, mealType, portionGrams, ingredients }: LogMealData) => {
      if (!review) {
        throw new Error(t('food.aiCamera.mealLoggingFailed'));
      }

      const imageUrl = await copyImageToDocumentDirectory(review.photoUri).catch(() => undefined);
      try {
        await logTrackedMeal({
          ingredients,
          date,
          mealType,
          portionGrams,
          mealName: review.meal.name,
          imageUrl,
          consumedTime: time,
        });
      } catch (error) {
        if (imageUrl) {
          await deleteFoodImage(imageUrl);
        }

        throw error;
      }

      setReview(null);
      dispatch({ type: 'reset' });
    },
    [review, t, dispatch, setReview]
  );

  return {
    ai,
    collectsPhotos: detailed && isMealPhotoMode,
    draft,
    dispatch,
    photoLimit,
    controls,
    isDraftFull: controls.addingToDraft && !controls.canAddPhoto,
    isSheetVisible,
    openSheet,
    hideSheet,
    error,
    clearError,
    takePhoto,
    estimateDraft,
    discardDraft,
    note,
    typedNote,
    setTypedNote,
    applyNote,
    review,
    dismissReview,
    logReview,
  };
}

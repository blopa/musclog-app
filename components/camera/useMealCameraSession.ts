import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { type MealReview, useMealPhotoEstimate } from '@/components/camera/useMealPhotoEstimate';
import type { LogMealData, MealReviewEdit } from '@/components/modals/LogMealModal';
import type { CameraMode } from '@/constants/camera';
import { findLiveIds } from '@/database/findLiveIds';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useMealPhotoLimit } from '@/hooks/useMealPhotoLimit';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
import { keptPhoto } from '@/utils/drafts/keptPhoto';
import {
  type MealEstimateDraft,
  mealEstimateDraftSchema,
  mealPhotoDraftSchema,
} from '@/utils/drafts/schemas';
import { fromStoredPhotoDraft, toStoredPhotoDraft } from '@/utils/drafts/storedPhotoDraft';
import { copyImageToDocumentDirectory, deleteFoodImage } from '@/utils/file';
import { mealPhotoContextFromDraft } from '@/utils/mealPhotoContext';
import {
  EMPTY_MEAL_PHOTO_DRAFT,
  hasDraftInput,
  mealCameraControls,
  type MealPhotoDraftAction,
  mealPhotoDraftReducer,
} from '@/utils/mealPhotoDraft';

export type PhotoNote = { description: string; tags: string[] };

const EMPTY_NOTE: PhotoNote = { description: '', tags: [] };

export function useMealCameraSession({
  visible,
  cameraMode,
  ai,
}: {
  visible: boolean;
  cameraMode: CameraMode;
  ai: CameraAiProcessing;
}) {
  const { t } = useTranslation();
  const { aiMealCameraFlow, aiProvider } = useSettings();
  const detailed = aiMealCameraFlow === 'detailed';
  const isMealPhotoMode = cameraMode === 'ai-meal-photo';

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
  const [reviewEdit, setReviewEdit] = useSubModalState<MealReviewEdit>(visible, {});
  const [isReviewHidden, setIsReviewHidden] = useSubModalVisibility(visible);
  const [note, setNote] = useState<PhotoNote | null>(null);
  const [typedNote, setTypedNote] = useState<PhotoNote>(EMPTY_NOTE);

  const controls = mealCameraControls({
    detailedFlow: detailed,
    isMealPhotoMode,
    draft,
    limit: photoLimit,
  });

  const photoDraft = useFormDraft({
    kind: 'cameraMeal',
    schema: mealPhotoDraftSchema,
    visible,
    enabled: detailed,
    ready: isMealPhotoMode,
    isDirty: hasDraftInput(draft),
    data: toStoredPhotoDraft(draft),
    onRestore: (saved) => setDraft(fromStoredPhotoDraft(saved)),
  });

  const restoreReview = async (saved: MealEstimateDraft | null) => {
    if (!saved) {
      return;
    }

    const liveFoods = await findLiveIds(
      'foods',
      saved.ingredients.flatMap((ingredient) => ingredient.foodId ?? [])
    );
    setReview({
      meal: saved.meal,
      ingredients: saved.ingredients.map(({ foodId, ...ingredient }) =>
        foodId && liveFoods.has(foodId) ? { ...ingredient, foodId } : ingredient
      ),
      changedRows: saved.changedRows,
      portionGrams: saved.portionGrams,
      photoUri: fromStoredImage(saved.photo) ?? '',
    });
  };

  const reviewDraft = useFormDraft<MealEstimateDraft | null>({
    kind: 'mealEstimate',
    schema: mealEstimateDraftSchema,
    visible,
    enabled: true,
    ready: isMealPhotoMode,
    isDirty: review !== null,
    data: review
      ? {
          meal: review.meal,
          ingredients: reviewEdit.ingredients ?? review.ingredients,
          changedRows: reviewEdit.changedRows ?? review.changedRows ?? [],
          portionGrams: reviewEdit.portionGrams ?? review.portionGrams,
          photo: toStoredImage(review.photoUri),
        }
      : null,
    onRestore: restoreReview,
  });

  const openSheet = useCallback(() => setIsSheetVisible(true), [setIsSheetVisible]);
  const hideSheet = useCallback(() => setIsSheetVisible(false), [setIsSheetVisible]);
  const clearError = useCallback(() => setError(null), [setError]);

  const showReview = useCallback(
    (next: MealReview) => {
      setReview({ ...next, photoUri: keptPhoto('mealEstimate', next.photoUri) });
      setReviewEdit({});
      setIsReviewHidden(false);
      dispatch({ type: 'reset' });
    },
    [dispatch, setReview, setReviewEdit, setIsReviewHidden]
  );

  const takePhoto = useCallback(
    async (uri: string) => {
      setError(null);
      if (detailed) {
        dispatch({ type: 'addPhoto', uri: keptPhoto('cameraMeal', uri), limit: photoLimit });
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
    photoDraft.startOver();
    setIsSheetVisible(false);
    dispatch({ type: 'reset' });
    setError(null);
  };

  const applyNote = useCallback((next: PhotoNote) => {
    setNote(next);
    setTypedNote(next);
  }, []);

  const dismissReview = useCallback(() => setIsReviewHidden(true), [setIsReviewHidden]);
  const editReview = useCallback(
    (edit: MealReviewEdit) => setReviewEdit((current) => ({ ...current, ...edit })),
    [setReviewEdit]
  );

  const startOverReview = () => {
    reviewDraft.startOver();
    setReview(null);
    setReviewEdit({});
  };

  const completeReview = reviewDraft.complete;
  const logReview = useCallback(
    async ({ date, time, mealType, portionGrams, ingredients }: LogMealData) => {
      if (!review) {
        throw new Error(t('food.aiCamera.mealLoggingFailed'));
      }

      const imageUrl = review.photoUri
        ? await copyImageToDocumentDirectory(review.photoUri).catch(() => undefined)
        : undefined;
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

      completeReview();
      setReview(null);
      dispatch({ type: 'reset' });
    },
    [review, t, completeReview, dispatch, setReview]
  );

  return {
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
    photoDraftRestored: photoDraft.restored,
    review: isReviewHidden ? null : review,
    reviewRestored: reviewDraft.restored,
    dismissReview,
    editReview,
    startOverReview,
    logReview,
  };
}

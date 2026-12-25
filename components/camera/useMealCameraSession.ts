import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CameraAiProcessing } from '@/components/camera/useCameraAiProcessing';
import { type MealReview, useMealPhotoEstimate } from '@/components/camera/useMealPhotoEstimate';
import type { LogMealData, MealReviewEdit } from '@/components/modals/LogMealModal';
import { findLiveIds } from '@/database/findLiveIds';
import { useFormDraft } from '@/hooks/useFormDraft';
import { useMealPhotoLimit } from '@/hooks/useMealPhotoLimit';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { logTrackedMeal } from '@/services/trackedMealLogging';
import { DRAFT_KEEPS_PHOTOS, fromStoredImage, toStoredImage } from '@/utils/drafts/draftImages';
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
  hasTypedDetails,
  mealCameraControls,
  type MealPhotoDraftAction,
  mealPhotoDraftReducer,
} from '@/utils/mealPhotoDraft';
import { withoutDeletedMeals } from '@/utils/mealReviewDishes';

export type PhotoNote = { description: string; tags: string[] };

export type ChangeOrigin = 'camera' | 'sheet' | 'review';

type SessionReview = Omit<MealReview, 'photoUri'> & {
  photoUri?: string;
  edit: MealReviewEdit;
};

const EMPTY_NOTE: PhotoNote = { description: '', tags: [] };

export function useMealCameraSession({
  visible,
  isMealPhotoMode,
  ai,
}: {
  visible: boolean;
  isMealPhotoMode: boolean;
  ai: CameraAiProcessing;
}) {
  const { t } = useTranslation();
  const { aiMealCameraFlow, aiProvider } = useSettings();
  const detailed = aiMealCameraFlow === 'detailed';

  const estimate = useMealPhotoEstimate(ai);
  const photoLimit = useMealPhotoLimit(visible && detailed, aiProvider);

  const [draft, setDraft] = useSubModalState(visible, EMPTY_MEAL_PHOTO_DRAFT);
  const dispatch = useCallback(
    (action: MealPhotoDraftAction) => setDraft((current) => mealPhotoDraftReducer(current, action)),
    [setDraft]
  );
  const [isSheetVisible, setIsSheetVisible] = useSubModalVisibility(visible);
  const [error, setError] = useSubModalState<string | null>(visible, null);
  const [review, setReview] = useSubModalState<SessionReview | null>(visible, null);
  const [isReviewHidden, setIsReviewHidden] = useSubModalVisibility(visible);
  const [reviewDismissedAt, setReviewDismissedAt] = useSubModalState<number | null>(visible, null);
  const [note, setNote] = useState<PhotoNote | null>(null);
  const [typedNote, setTypedNote] = useState<PhotoNote>(EMPTY_NOTE);

  const photoDraft = useFormDraft({
    kind: 'cameraMeal',
    schema: mealPhotoDraftSchema,
    visible,
    enabled: detailed,
    ready: isMealPhotoMode,
    data: hasDraftInput(draft) ? toStoredPhotoDraft(draft) : null,
    onRestore: (saved) => {
      setDraft(fromStoredPhotoDraft(saved));
      setIsSheetVisible(true);
    },
  });

  const controls = mealCameraControls({
    detailedFlow: detailed,
    isMealPhotoMode,
    draft,
    limit: photoLimit,
    photosSurviveClose: DRAFT_KEEPS_PHOTOS,
    restored: photoDraft.restored,
  });

  const restoreReview = async (saved: MealEstimateDraft, canApply: () => boolean) => {
    const [liveFoods, liveMeals] = await Promise.all([
      findLiveIds(
        'foods',
        saved.ingredients.flatMap((ingredient) => ingredient.foodId ?? [])
      ),
      findLiveIds(
        'meals',
        saved.ingredients.flatMap((ingredient) => ingredient.mealId ?? [])
      ),
    ]);
    if (!canApply()) {
      return;
    }

    setIsReviewHidden(false);
    setReview({
      meal: saved.meal,
      ingredients: withoutDeletedMeals(saved.ingredients, liveMeals).map(
        ({ foodId, ...ingredient }) =>
          foodId && liveFoods.has(foodId) ? { ...ingredient, foodId } : ingredient
      ),
      photoUri: fromStoredImage(saved.photo),
      edit: { changedRows: saved.changedRows, portionGrams: saved.portionGrams },
    });
  };

  const reviewDraft = useFormDraft<MealEstimateDraft>({
    kind: 'mealEstimate',
    schema: mealEstimateDraftSchema,
    visible,
    enabled: true,
    ready: isMealPhotoMode,
    data: review
      ? {
          meal: review.meal,
          ingredients: review.edit.ingredients ?? review.ingredients,
          changedRows: review.edit.changedRows ?? [],
          portionGrams: review.edit.portionGrams,
          photo: toStoredImage(review.photoUri),
        }
      : null,
    onRestore: restoreReview,
  });

  const getDraftOffer = () => {
    if (!isMealPhotoMode || hasDraftInput(draft)) {
      return null;
    }

    if (review && isReviewHidden) {
      return {
        ...reviewDraft,
        availableAt: reviewDismissedAt,
        resume: () => setIsReviewHidden(false),
        discard: () => {
          reviewDraft.startOver();
          setReview(null);
        },
      };
    }

    if (reviewDraft.availableAt !== null) {
      return {
        ...reviewDraft,
        resume: () => {
          photoDraft.cancelResume();
          reviewDraft.resume();
        },
      };
    }

    if (photoDraft.availableAt !== null) {
      return {
        ...photoDraft,
        resume: () => {
          reviewDraft.cancelResume();
          photoDraft.resume();
        },
      };
    }

    return null;
  };

  const draftOffer = getDraftOffer();

  const openSheet = useCallback(() => setIsSheetVisible(true), [setIsSheetVisible]);
  const hideSheet = useCallback(() => setIsSheetVisible(false), [setIsSheetVisible]);
  const clearError = useCallback(() => setError(null), [setError]);

  const showReview = useCallback(
    (next: MealReview) => {
      setReview({ ...next, photoUri: keptPhoto('mealEstimate', next.photoUri), edit: {} });
      setIsReviewHidden(false);
      dispatch({ type: 'reset' });
    },
    [dispatch, setReview, setIsReviewHidden]
  );

  const { cancelResume: cancelPhotoResume } = photoDraft;
  const { cancelResume: cancelReviewResume } = reviewDraft;
  const takePhoto = useCallback(
    async (uri: string, { onFailure }: { onFailure?: (message: string) => void } = {}) => {
      setError(null);
      if (!hasDraftInput(draft)) {
        cancelPhotoResume();
        cancelReviewResume();
      }

      if (detailed) {
        dispatch({ type: 'addPhoto', uri: keptPhoto('cameraMeal', uri), limit: photoLimit });
        setIsSheetVisible(true);

        return;
      }

      await estimate({
        photos: [uri],
        context: note ?? undefined,
        onEstimate: showReview,
        onError: onFailure ?? setError,
      });
    },
    [
      detailed,
      photoLimit,
      note,
      estimate,
      showReview,
      dispatch,
      setError,
      setIsSheetVisible,
      draft,
      cancelPhotoResume,
      cancelReviewResume,
    ]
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

  const dismissReview = useCallback(() => {
    setReviewDismissedAt(Date.now());
    setIsReviewHidden(true);
  }, [setReviewDismissedAt, setIsReviewHidden]);
  const reopenReview = useCallback(() => setIsReviewHidden(false), [setIsReviewHidden]);
  const editReview = useCallback(
    (patch: MealReviewEdit) =>
      setReview((current) => current && { ...current, edit: { ...current.edit, ...patch } }),
    [setReview]
  );

  const startOverReview = () => {
    reviewDraft.startOver();
    setReview(null);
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
        const { usedImage } = await logTrackedMeal({
          ingredients,
          date,
          mealType,
          portionGrams,
          mealName: review.meal.name,
          imageUrl,
          consumedTime: time,
        });
        if (imageUrl && !usedImage) {
          await deleteFoodImage(imageUrl);
        }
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

  const suspend = (origin: ChangeOrigin) => {
    if (origin === 'sheet') {
      hideSheet();
    } else if (origin === 'review') {
      dismissReview();
    }
  };

  const resume = (origin: ChangeOrigin | undefined) => {
    if (origin === 'sheet') {
      openSheet();
    } else if (origin === 'review') {
      reopenReview();
    }
  };

  const resumeKept = () => {
    if (review !== null && isReviewHidden) {
      reopenReview();

      return true;
    }

    if (draft.photos.length > 0) {
      openSheet();

      return true;
    }

    return false;
  };

  const abandon = (origin: ChangeOrigin | undefined) => {
    if (origin === 'review') {
      startOverReview();
    }

    if (hasDraftInput(draft)) {
      discardDraft();
    } else {
      hideSheet();
    }
  };

  return {
    draftOffer,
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
    holdsOnlyThisPhoto:
      !hasTypedDetails(draft) && (!(detailed && isMealPhotoMode) || draft.photos.length === 1),
    suspend,
    resume,
    resumeKept,
    abandon,
    editReview,
    startOverReview,
    logReview,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfettiActivity } from '@/context/ConfettiInteractionsContext';
import { useSnackbar } from '@/context/SnackbarContext';
import { NutritionService } from '@/database/services/NutritionService';
import { useConfettiTrigger } from '@/hooks/useConfettiTrigger';
import { useFormDraft } from '@/hooks/useFormDraft';
import type { MealReviewEdit } from '@/hooks/useMealReviewFoods';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import i18n from '@/lang/lang';
import AiService from '@/services/AiService';
import { saveGeneratedMeal } from '@/services/generatedMealSaving';
import { describeAiError } from '@/utils/aiErrors';
import { type CoachAIConfig, reportAiError } from '@/utils/coachAI';
import { estimateNutritionFromPhoto, trackMeal } from '@/utils/coachMealEstimate';
import type { TrackMealIngredient } from '@/utils/coachNutritionTypes';
import { mealPhotoDraftSchema } from '@/utils/drafts/schemas';
import { fromStoredPhotoDraft, toStoredPhotoDraft } from '@/utils/drafts/storedPhotoDraft';
import { handleError } from '@/utils/handleError';
import {
  appendProgressLine,
  type MealEstimateProgressLine,
  mealEstimateProgressLine,
  type MealEstimateProgressListener,
} from '@/utils/mealEstimateProgress';
import { EMPTY_MEAL_PHOTO_DRAFT, hasDraftInput, type MealPhotoDraft } from '@/utils/mealPhotoDraft';
import { readMealPhotosAsBase64 } from '@/utils/mealPhotoFiles';

const SHEET_CLOSE_MS = 300;

export type GeneratedMealRequest = {
  description: string;
  tags: string[];
  photos: string[];
};

export type GeneratedMeal = {
  ingredients: TrackMealIngredient[];
  name: string;
  suggestedName: string;
  edit: MealReviewEdit;
};

export type GeneratedMealPatch =
  | Partial<Pick<GeneratedMeal, 'name' | 'edit'>>
  | ((current: GeneratedMeal) => Partial<Pick<GeneratedMeal, 'name' | 'edit'>>);

export type MealGenerationSession = {
  request: GeneratedMealRequest;
  review: GeneratedMeal | null;
  steps: MealEstimateProgressLine[] | null;
};

type UseGenerateMealFromAiOptions = {
  visible: boolean;
  refresh: () => Promise<unknown>;
  closeAddMealSheet: () => void;
};

async function estimateRequest(
  config: CoachAIConfig,
  { description, tags, photos }: GeneratedMealRequest,
  onProgress: MealEstimateProgressListener
) {
  if (photos.length > 0) {
    return estimateNutritionFromPhoto(
      config,
      await readMealPhotosAsBase64(photos),
      { description, tags },
      onProgress
    );
  }

  const userContent = [
    description.trim(),
    tags.length > 0 ? `${i18n.t('meals.generateAI.preferencesLabel')}: ${tags.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('. ');

  return trackMeal(config, userContent, undefined, onProgress);
}

export function useGenerateMealFromAi({
  visible,
  refresh,
  closeAddMealSheet,
}: UseGenerateMealFromAiOptions) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { triggerConfetti } = useConfettiTrigger();
  const { isAiMealPhotoEnabled } = useSettings();
  const [session, setSession] = useSubModalState<MealGenerationSession | null>(visible, null);
  const [isSaving, setIsSaving] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const [contextVisible, setContextVisible] = useSubModalVisibility(visible);
  const [draft, setDraft] = useSubModalState<MealPhotoDraft>(visible, EMPTY_MEAL_PHOTO_DRAFT);
  const saved = useFormDraft({
    kind: 'generatedMeal',
    schema: mealPhotoDraftSchema,
    visible,
    enabled: true,
    data: hasDraftInput(draft) ? toStoredPhotoDraft(draft) : null,
    onRestore: (stored) => setDraft(fromStoredPhotoDraft(stored)),
  });
  const { complete: completeGeneration, startOver: dropSavedDraft } = saved;

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  useEffect(() => (visible ? abort : undefined), [visible, abort]);

  const startOver = () => {
    dropSavedDraft();
    setDraft(EMPTY_MEAL_PHOTO_DRAFT);
  };

  const reopenContext = () => {
    setTimeout(() => setContextVisible(true), SHEET_CLOSE_MS);
  };

  const openContext = () => {
    if (session) {
      return;
    }

    closeAddMealSheet();
    reopenContext();
  };

  const generate = async (request: GeneratedMealRequest, previous: GeneratedMeal | null) => {
    if (abortRef.current) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSession({ request, review: previous, steps: [] });

    const fail = (message: string) => {
      showSnackbar('error', message);
      if (previous) {
        setSession({ request, review: previous, steps: null });

        return;
      }

      setSession(null);
      reopenContext();
    };

    const onProgress: MealEstimateProgressListener = (progress) => {
      if (controller.signal.aborted) {
        return;
      }

      const line = mealEstimateProgressLine(progress);
      setSession((current) =>
        current?.steps ? { ...current, steps: appendProgressLine(current.steps, line) } : current
      );
    };

    try {
      const config = await AiService.getAiConfig();
      if (controller.signal.aborted) {
        return;
      }

      if (!config) {
        fail(t('meals.generateAI.aiNotConfigured'));

        return;
      }

      const result = await estimateRequest(
        { ...config, signal: controller.signal },
        request,
        onProgress
      );
      const estimated = result?.meals.flatMap((meal) => meal.ingredients) ?? [];
      const ingredients =
        estimated.length > 0
          ? await NutritionService.normalizeAiMealIngredients(estimated)
          : estimated;
      if (controller.signal.aborted) {
        return;
      }

      if (ingredients.length === 0) {
        fail(t('meals.generateAI.errorMessage'));

        return;
      }

      const suggestedName =
        result?.meals[0]?.mealName?.trim() ||
        request.description.trim() ||
        request.tags.join(', ') ||
        t('meals.customMeal');

      setSession({
        request,
        steps: null,
        review: { ingredients, name: suggestedName, suggestedName, edit: {} },
      });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      reportAiError(error, 'MyMealsModal.generateMeal');
      fail(describeAiError(error, t) ?? t('meals.generateAI.errorMessage'));
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const applyContext = async (context: { description: string; tags: string[] }) => {
    const photos = isAiMealPhotoEnabled ? draft.photos : [];
    await new Promise((resolve) => setTimeout(resolve, SHEET_CLOSE_MS));
    await generate({ ...context, photos }, null);
  };

  const regenerate = async () => {
    if (session?.review) {
      await generate(session.request, session.review);
    }
  };

  const cancel = () => {
    abort();
    if (!session?.steps) {
      setSession(null);

      return;
    }

    if (session.review) {
      setSession({ ...session, steps: null });

      return;
    }

    setSession(null);
    reopenContext();
  };

  const updateReview = (patch: GeneratedMealPatch) => {
    setSession((current) => {
      if (!current?.review) {
        return current;
      }

      const resolved = typeof patch === 'function' ? patch(current.review) : patch;

      return { ...current, review: { ...current.review, ...resolved } };
    });
  };

  const save = async (ingredients: TrackMealIngredient[]): Promise<boolean> => {
    if (!session?.review || isSaving) {
      return false;
    }

    setIsSaving(true);
    try {
      await saveGeneratedMeal({
        name: session.review.name.trim() || session.review.suggestedName,
        description: session.request.description.trim(),
        ingredients,
        photoUri: session.request.photos[0],
      });
    } catch (error) {
      handleError(error, 'useGenerateMealFromAi.save', {
        snackbarMessage: t('meals.generateAI.saveError'),
      });

      return false;
    } finally {
      setIsSaving(false);
    }

    completeGeneration();
    setDraft(EMPTY_MEAL_PHOTO_DRAFT);
    setSession(null);
    triggerConfetti(ConfettiActivity.FIRST_MEAL_CREATED);
    await refresh();

    return true;
  };

  return {
    session,
    isGenerating: Boolean(session?.steps),
    isSaving,
    contextVisible,
    closeContext: () => setContextVisible(false),
    openContext,
    applyContext,
    regenerate,
    cancel,
    updateReview,
    save,
    draft,
    setDraft,
    restored: saved.restored,
    savedDraft: saved,
    startOver,
  };
}

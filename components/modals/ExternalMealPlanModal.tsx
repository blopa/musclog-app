import { CalendarCheck } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { TextButton } from 'platework/src/components/TextButton';
import { SkinBox } from 'platework/src/skin/SkinBox';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { ExternalMealPlanChecking } from '@/components/nutrition/mealPrep/ExternalMealPlanChecking';
import { ExternalMealPlanReview } from '@/components/nutrition/mealPrep/ExternalMealPlanReview';
import { useSnackbar } from '@/context/SnackbarContext';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import {
  EMPTY_IMPORT_ERROR_KEY,
  type ExternalHandoffCopy,
  SHARED_HANDOFF_COPY,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  type MealPlanCheckProgress,
  type ResolvedMealPlanIngredient,
  resolveMealPlanIngredients,
} from '@/services/mealPlanIngredientResolution';
import {
  applyMealPlanReplacement,
  type MealPlanDraft,
  mealPlanIngredientFromPickedFood,
  type MealPlanIngredientTarget,
  mealPlanNeedsNutritionReview,
  type MealPlanReplacementRefusal,
  removeMealPlanIngredient,
} from '@/services/mealPlanReplacement';
import { saveExternalMealPlan } from '@/services/saveExternalMealPlan';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { sanitizeVolumeEntry } from '@/utils/foodAmountEntry';
import { foodToday } from '@/utils/foodDay';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import {
  buildMealPlanPrompt,
  MAX_MEAL_PLAN_BYTES,
  MealPlanParseError,
  parseMealPlanJson,
} from '@/utils/mealPlanExchange';
import { type MealPlanSummary, summarizeMealPlan } from '@/utils/mealPlanSummary';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DiscardChangesModal } from './DiscardChangesModal';
import { DraftIngredientDetailsModal } from './DraftIngredientDetailsModal';
import { FullScreenModal } from './FullScreenModal';

const handoffCopy: ExternalHandoffCopy = {
  ...SHARED_HANDOFF_COPY,
  intro: 'food.externalMealPlan.intro',
  steps: [
    'food.externalMealPlan.steps.one',
    'food.externalMealPlan.steps.two',
    'food.externalMealPlan.steps.three',
  ],
  backSection: 'food.externalMealPlan.backSection',
  importFile: 'food.externalMealPlan.importFile',
  noFile: 'food.externalMealPlan.noFile',
  tooLarge: 'food.externalMealPlan.tooLarge',
  linkError: 'food.externalMealPlan.linkError',
};

type PlanOrigin = { ingredient: ResolvedMealPlanIngredient; localFoodId?: string };
type Review = MealPlanDraft & { startDate: Date; loaded: MealPlanDraft; loadedStartDate: Date };
type Checking = { summary: MealPlanSummary; progress: MealPlanCheckProgress };
const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
  unsupported: 'food.externalMealPlan.unsupportedFood',
} as const satisfies Record<MealPlanReplacementRefusal, string>;
type ExternalMealPlanModalProps = {
  visible: boolean;
  onClose: () => void;
  onCreated?: (startDate: Date) => void;
  incoming?: IncomingOpenLink | null;
};

export function ExternalMealPlanModal({
  visible,
  onClose,
  onCreated,
  incoming = null,
}: ExternalMealPlanModalProps) {
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const [review, setReview] = useSubModalState<Review | null>(visible, null);
  const [datePickerOpen, setDatePickerOpen] = useSubModalVisibility(visible);
  const [changing, setChanging] = useSubModalState<MealPlanIngredientTarget | null>(visible, null);
  const [checking, setChecking] = useSubModalState<Checking | null>(visible, null);
  const isChecking = checking !== null;
  const [isSaving, setIsSaving] = useState(false);
  const checkRef = useRef<AbortController | null>(null);
  const saveRef = useRef(false);

  useEffect(() => {
    return () => checkRef.current?.abort();
  }, [visible]);

  const accept = async (text: string): Promise<string | null> => {
    if (saveRef.current) {
      return t('food.externalMealPlan.couldNotCheck');
    }

    checkRef.current?.abort();
    checkRef.current = null;
    setChanging(null);
    setReview(null);
    setChecking(null);
    if (!text.trim()) {
      return t(EMPTY_IMPORT_ERROR_KEY);
    }

    let parsed;
    try {
      parsed = parseMealPlanJson(text);
    } catch (error) {
      if (error instanceof MealPlanParseError && error.code === 'too-large') {
        return t('food.externalMealPlan.tooLarge');
      }

      if (error instanceof MealPlanParseError && error.code === 'newer-version') {
        return t('food.externalLog.errors.newerVersion');
      }

      return t('food.externalMealPlan.invalid');
    }

    const request = new AbortController();
    checkRef.current = request;
    setChecking({ summary: summarizeMealPlan(parsed), progress: { checked: 0, total: 0 } });
    try {
      const plan = await resolveMealPlanIngredients(parsed, {
        signal: request.signal,
        onProgress: (progress) => {
          if (checkRef.current === request) {
            setChecking((latest) => (latest ? { ...latest, progress } : latest));
          }
        },
      });
      if (!request.signal.aborted) {
        const loaded = { plan, localFoods: new Map() };
        const startDate = foodToday();
        setReview({ ...loaded, startDate, loaded, loadedStartDate: startDate });
      }

      return null;
    } catch {
      return request.signal.aborted ? null : t('food.externalMealPlan.couldNotCheck');
    } finally {
      if (checkRef.current === request) {
        checkRef.current = null;
        if (!request.signal.aborted) {
          setChecking(null);
        }
      }
    }
  };

  const handoff = useExternalAssistantImport({
    buildInstructions: () => buildMealPlanPrompt(i18n.resolvedLanguage ?? i18n.language),
    maxBytes: MAX_MEAL_PLAN_BYTES,
    accept,
    copy: handoffCopy,
    scope: 'ExternalMealPlanModal',
    visible,
    incoming,
    replaceIncomingWhileReading: true,
  });

  const close = () => {
    if (saveRef.current) {
      return;
    }

    checkRef.current?.abort();
    handoff.reset();
    setChecking(null);
    setChanging(null);
    setReview(null);
    onClose();
  };

  const isDirty =
    review !== null &&
    (review.plan !== review.loaded.plan ||
      review.localFoods !== review.loaded.localFoods ||
      review.startDate.getTime() !== review.loadedStartDate.getTime());
  const discardGuard = useDiscardGuard({ visible, isDirty, onDiscard: close });

  const save = async () => {
    if (!review || isChecking || changing || saveRef.current) {
      return;
    }

    saveRef.current = true;
    setIsSaving(true);
    try {
      await saveExternalMealPlan(
        review.plan,
        review.startDate,
        {
          'provided-fallback': t('food.externalMealPlan.providedFallback'),
          'ai-estimate': t('food.externalMealPlan.aiEstimate'),
        },
        { reviewedLocalFoods: review.localFoods }
      );
    } catch {
      // Do not attach imported names, nutrition or payloads to diagnostics.
      showSnackbar('error', t('food.externalMealPlan.saveError'));
      return;
    } finally {
      saveRef.current = false;
      setIsSaving(false);
    }

    showSnackbar('success', t('food.externalMealPlan.saved'));
    onCreated?.(review.startDate);
    close();
  };

  const footer =
    review && !isChecking ? (
      <Button
        label={t('food.externalMealPlan.save')}
        icon={CalendarCheck}
        onPress={save}
        loading={isSaving}
        disabled={isSaving || changing !== null}
        variant="accent"
        width="full"
      />
    ) : undefined;
  const pasteSheetVisible = handoff.pasteSheetProps.visible && !isChecking && !review;
  const needsReview = review ? mealPlanNeedsNutritionReview(review) : false;
  const settledStep = review ? 'review' : 'handoff';
  const changingRecipe = changing
    ? review?.plan.recipes.find(({ id }) => id === changing.recipeId)
    : undefined;
  const changingIngredient = changing ? changingRecipe?.ingredients[changing.index] : undefined;

  const sourceLabel = (ingredient: ResolvedMealPlanIngredient, localFoodId?: string) => {
    if (localFoodId) {
      return t('food.estimateReview.yourFood');
    }

    if (ingredient.nutritionStatus === 'provider') {
      return t('food.externalMealPlan.verified', {
        source: ingredient.source === 'off' ? 'Open Food Facts' : 'USDA',
      });
    }

    return t(
      ingredient.nutritionStatus === 'provided-fallback'
        ? 'food.externalMealPlan.providedFallback'
        : 'food.externalMealPlan.aiEstimate'
    );
  };

  const replaceIngredient = (
    draft: IngredientDraft<PlanOrigin>,
    picked: UnifiedFoodResult
  ): IngredientDraft<PlanOrigin> | null => {
    const replacement = mealPlanIngredientFromPickedFood(draft, picked);
    if (!replacement.ok) {
      showSnackbar('error', t(REFUSED_PICKS[replacement.reason]));
      return null;
    }

    const { ingredient, localFoodId } = replacement;
    return {
      name: ingredient.name,
      grams: draft.grams,
      nutritionPer100g: ingredient.nutritionPer100g,
      microsPer100g: ingredient.microsPer100g,
      origin: { ingredient, localFoodId },
      sourceLabel: sourceLabel(ingredient, localFoodId),
    };
  };

  const applyIngredient = (
    target: MealPlanIngredientTarget,
    original: ResolvedMealPlanIngredient,
    draft: IngredientDraft<PlanOrigin>
  ) => {
    const volume = sanitizeVolumeEntry(draft.volume);
    let ingredient: ResolvedMealPlanIngredient;
    if (draft.origin) {
      ingredient = { ...draft.origin.ingredient, grams: draft.grams, volume };
    } else {
      ingredient = {
        name: draft.name,
        grams: draft.grams,
        nutritionPer100g: draft.nutritionPer100g,
        microsPer100g: draft.microsPer100g,
        source: 'ai',
        externalId: null,
        nutritionStatus: 'ai-estimate',
        volume,
      };
    }

    setChanging(null);
    setReview((latest) =>
      latest?.plan.recipes.find(({ id }) => id === target.recipeId)?.ingredients[target.index] ===
      original
        ? {
            ...latest,
            ...applyMealPlanReplacement(latest, target, {
              ok: true,
              ingredient,
              localFoodId: draft.origin?.localFoodId,
            }),
          }
        : latest
    );
  };

  const removeIngredient = (
    target: MealPlanIngredientTarget,
    original: ResolvedMealPlanIngredient
  ) => {
    setChanging(null);
    setReview((latest) =>
      latest?.plan.recipes.find(({ id }) => id === target.recipeId)?.ingredients[target.index] ===
      original
        ? { ...latest, ...removeMealPlanIngredient(latest, target) }
        : latest
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      title={t('food.externalMealPlan.title')}
      onClose={discardGuard.requestClose}
      closable={!isSaving}
      footer={footer}
      scrollViewKey={checking ? 'checking' : settledStep}
      modals={
        <>
          <PasteJsonSheet
            {...handoff.pasteSheetProps}
            visible={pasteSheetVisible}
            title={t('food.externalMealPlan.pasteTitle')}
            subtitle={t('food.externalMealPlan.pasteHint')}
            placeholder={t('food.externalLog.paste.placeholder')}
          />
          <DatePickerModal
            today={foodToday()}
            visible={review ? datePickerOpen : false}
            onClose={() => setDatePickerOpen(false)}
            selectedDate={review?.startDate ?? foodToday()}
            onDateSelect={(date) => {
              setReview((current) =>
                current ? { ...current, startDate: localCalendarDayDate(date) } : null
              );
              setDatePickerOpen(false);
            }}
          />
          {changing && changingIngredient && review ? (
            // eslint-disable-next-line local/no-sibling-modals -- the host's `modals` slot; opens in review only
            <DraftIngredientDetailsModal
              getLocalFoodId={(origin) => origin.localFoodId}
              initial={{
                name: changingIngredient.name,
                grams: changingIngredient.grams,
                nutritionPer100g: changingIngredient.nutritionPer100g,
                microsPer100g: changingIngredient.microsPer100g,
                origin: {
                  ingredient: changingIngredient,
                  localFoodId: review.localFoods.get(changingIngredient),
                },
                sourceLabel: sourceLabel(
                  changingIngredient,
                  review.localFoods.get(changingIngredient)
                ),
                volume: sanitizeVolumeEntry(changingIngredient.volume),
              }}
              gramsRange={[0.01, 25000]}
              maxNameLength={120}
              onClose={() => setChanging(null)}
              onReplace={replaceIngredient}
              onApply={(draft) => applyIngredient(changing, changingIngredient, draft)}
              onRemove={
                changingRecipe && changingRecipe.ingredients.length > 1
                  ? () => removeIngredient(changing, changingIngredient)
                  : undefined
              }
            />
          ) : null}
          {/* eslint-disable-next-line local/no-sibling-modals -- the host's `modals` slot; asked on close only */}
          <DiscardChangesModal {...discardGuard.confirmationProps} />
        </>
      }
    >
      {checking ? (
        <ExternalMealPlanChecking summary={checking.summary} progress={checking.progress} />
      ) : null}
      {!review && !isChecking ? (
        <ExternalAssistantHandoff copy={handoffCopy} handoff={handoff} />
      ) : null}
      {review && !isChecking ? (
        <View className="gap-5 px-4 pb-8 pt-4">
          <View className="gap-2">
            <Text className="text-xl font-semibold text-text-primary">{review.plan.name}</Text>
            <Text className="text-sm text-text-secondary">{t('food.externalMealPlan.review')}</Text>
            {review.plan.notes ? (
              <Text className="text-sm text-text-secondary">{review.plan.notes}</Text>
            ) : null}
          </View>
          {needsReview ? (
            <SkinBox tone="warning" className="rounded-control bg-tint-warning p-3">
              <Text className="text-sm text-text-primary">
                {t('food.externalMealPlan.fallbackWarning')}
              </Text>
            </SkinBox>
          ) : null}
          <AiOutputNotice kind="plan" />
          <DatePickerInput
            today={foodToday()}
            label={t('food.externalMealPlan.startDate')}
            selectedDate={review.startDate}
            onPress={() => setDatePickerOpen(true)}
            disabled={isSaving}
          />
          <ExternalMealPlanReview
            plan={review.plan}
            startDate={review.startDate}
            localFoods={review.localFoods}
            disabled={isSaving || changing !== null}
            onChangeIngredient={setChanging}
          />
          <TextButton
            label={t('food.externalMealPlan.tryAnother')}
            disabled={isSaving}
            onPress={() => {
              handoff.reset();
              setReview(null);
            }}
          />
        </View>
      ) : null}
    </FullScreenModal>
  );
}

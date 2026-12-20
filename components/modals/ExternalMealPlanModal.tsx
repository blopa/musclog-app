import { CalendarCheck } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { Button } from '@/components/theme/Button';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import {
  EMPTY_IMPORT_ERROR_KEY,
  type ExternalHandoffCopy,
  SHARED_HANDOFF_COPY,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import {
  type ResolvedMealPlan,
  resolveMealPlanIngredients,
} from '@/services/mealPlanIngredientResolution';
import {
  externalMealPlanDate,
  externalMealServingNutrition,
  saveExternalMealPlan,
} from '@/services/saveExternalMealPlan';
import { formatLocalCalendarMonthDayShortIntl, localCalendarDayDate } from '@/utils/calendarDate';
import {
  buildMealPlanPrompt,
  MAX_MEAL_PLAN_BYTES,
  MealPlanParseError,
  parseMealPlanJson,
} from '@/utils/mealPlanExchange';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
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

type Review = { plan: ResolvedMealPlan; startDate: Date };
type ExternalMealPlanModalProps = {
  visible: boolean;
  onClose: () => void;
  onCreated?: (startDate: Date) => void;
  incoming?: IncomingOpenLink | null;
};

const statusKeys = {
  provider: 'food.externalMealPlan.verified',
  'provided-fallback': 'food.externalMealPlan.providedFallback',
  'ai-estimate': 'food.externalMealPlan.aiEstimate',
} as const;

export function ExternalMealPlanModal({
  visible,
  onClose,
  onCreated,
  incoming = null,
}: ExternalMealPlanModalProps) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const { showSnackbar } = useSnackbar();
  const { intuitiveEatingMode } = useSettings();
  const { formatDecimal, locale } = useFormatAppNumber();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const [review, setReview] = useSubModalState<Review | null>(visible, null);
  const [datePickerOpen, setDatePickerOpen] = useSubModalVisibility(visible);
  const [isChecking, setIsChecking] = useSubModalVisibility(visible);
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
    setReview(null);
    setIsChecking(false);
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
    setIsChecking(true);
    try {
      const plan = await resolveMealPlanIngredients(parsed, { signal: request.signal });
      if (!request.signal.aborted) {
        setReview({ plan, startDate: localCalendarDayDate(new Date()) });
      }
      return null;
    } catch {
      return request.signal.aborted ? null : t('food.externalMealPlan.couldNotCheck');
    } finally {
      if (checkRef.current === request) {
        checkRef.current = null;
        if (!request.signal.aborted) {
          setIsChecking(false);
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
    setIsChecking(false);
    setReview(null);
    onClose();
  };

  const save = async () => {
    if (!review || isChecking || saveRef.current) {
      return;
    }
    saveRef.current = true;
    setIsSaving(true);
    try {
      await saveExternalMealPlan(review.plan, review.startDate, {
        'provided-fallback': t('food.externalMealPlan.providedFallback'),
        'ai-estimate': t('food.externalMealPlan.aiEstimate'),
      });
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
        disabled={isSaving}
        variant="accent"
        width="full"
      />
    ) : undefined;
  const recipes = new Map(review?.plan.recipes.map((recipe) => [recipe.id, recipe]));
  const needsReview = review?.plan.recipes.some((recipe) =>
    recipe.ingredients.some((ingredient) => ingredient.nutritionStatus !== 'provider')
  );
  const status = (
    <View className="flex-row items-center gap-2" accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.colors.accent.primary} />
      <Text className="shrink text-sm text-text-secondary">
        {t('food.externalMealPlan.checking')}
      </Text>
    </View>
  );

  return (
    <FullScreenModal
      visible={visible}
      title={t('food.externalMealPlan.title')}
      onClose={close}
      closable={!isSaving}
      footer={footer}
    >
      {isChecking ? <View className="p-4">{status}</View> : null}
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
            <Text className="bg-bg-secondary rounded-control border border-border-light p-3 text-sm text-text-primary">
              {t('food.externalMealPlan.fallbackWarning')}
            </Text>
          ) : null}
          <AiOutputNotice kind="plan" />
          <DatePickerInput
            label={t('food.externalMealPlan.startDate')}
            selectedDate={review.startDate}
            onPress={() => setDatePickerOpen(true)}
            disabled={isSaving}
          />
          <View className="gap-2">
            <SectionLabel>{t('food.externalMealPlan.plannedMeals')}</SectionLabel>
            {review.plan.meals.map((entry, index) => (
              <View
                key={`${entry.day}-${entry.mealType}-${entry.recipeId}-${index}`}
                className="bg-bg-secondary rounded-control border border-border-light p-3"
              >
                <Text className="font-semibold text-text-primary">
                  {recipes.get(entry.recipeId)?.name}
                </Text>
                <Text className="text-sm text-text-secondary">
                  {t('food.externalMealPlan.slot', {
                    date: formatLocalCalendarMonthDayShortIntl(
                      externalMealPlanDate(review.startDate, entry.day),
                      locale
                    ),
                    meal: t(`food.meals.${entry.mealType === 'snack' ? 'snacks' : entry.mealType}`),
                    amount: formatDecimal(entry.servings, 2),
                  })}
                </Text>
              </View>
            ))}
          </View>
          <View className="gap-3">
            <SectionLabel>{t('food.externalMealPlan.ingredients')}</SectionLabel>
            {review.plan.recipes.map((recipe) => {
              const nutrients = externalMealServingNutrition(recipe);
              return (
                <View
                  key={recipe.id}
                  className="bg-bg-secondary gap-2 rounded-control border border-border-light p-3"
                >
                  <Text className="font-semibold text-text-primary">{recipe.name}</Text>
                  {recipe.instructions ? (
                    <Text className="text-sm text-text-secondary">{recipe.instructions}</Text>
                  ) : null}
                  {!intuitiveEatingMode ? (
                    <Text className="text-sm text-text-secondary">
                      {t('food.externalMealPlan.perServing', {
                        energy: formatEnergyWithUnit(nutrients.calories),
                        protein: formatDecimal(nutrients.protein, 1),
                        carbs: formatDecimal(nutrients.carbs, 1),
                        fat: formatDecimal(nutrients.fat, 1),
                        fiber: formatDecimal(nutrients.fiber, 1),
                      })}
                    </Text>
                  ) : null}
                  {recipe.ingredients.map((ingredient, index) => (
                    <View key={`${ingredient.name}-${index}`} className="gap-0.5">
                      <Text className="text-sm text-text-primary">
                        {t('food.externalMealPlan.ingredientQuantity', {
                          name: ingredient.name,
                          grams: formatDecimal(ingredient.grams, 2),
                        })}
                      </Text>
                      <Text className="text-xs text-text-secondary">
                        {t(statusKeys[ingredient.nutritionStatus], {
                          source: ingredient.source === 'off' ? 'Open Food Facts' : 'USDA',
                        })}
                      </Text>
                      {ingredient.providerName && ingredient.providerName !== ingredient.name ? (
                        <Text className="text-xs text-text-secondary">
                          {t('food.externalMealPlan.catalogueName', {
                            name: ingredient.providerName,
                          })}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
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

      <PasteJsonSheet
        {...handoff.pasteSheetProps}
        busy={isChecking}
        title={t('food.externalMealPlan.pasteTitle')}
        subtitle={t('food.externalMealPlan.pasteHint')}
        placeholder={t('food.externalLog.paste.placeholder')}
      />
      <DatePickerModal
        visible={datePickerOpen && !!review}
        onClose={() => setDatePickerOpen(false)}
        selectedDate={review?.startDate ?? new Date()}
        onDateSelect={(date) => {
          setReview((current) =>
            current ? { ...current, startDate: localCalendarDayDate(date) } : null
          );
          setDatePickerOpen(false);
        }}
      />
    </FullScreenModal>
  );
}

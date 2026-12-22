import { Utensils } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import { PasteJsonSheet } from '@/components/aiOnboarding/PasteJsonSheet';
import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { GenericCard } from '@/components/cards/GenericCard';
import { ExternalAssistantHandoff } from '@/components/externalAssistant/ExternalAssistantHandoff';
import { FilterTabs } from '@/components/FilterTabs';
import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { Button } from '@/components/theme/Button';
import { IconBadge } from '@/components/theme/IconBadge';
import { SectionLabel } from '@/components/theme/SectionLabel';
import { TextInput } from '@/components/theme/TextInput';
import { ToggleInput } from '@/components/theme/ToggleInput';
import { useSnackbar } from '@/context/SnackbarContext';
import type { MealType } from '@/database/models/NutritionLog';
import { FoodService } from '@/database/services/FoodService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import {
  EMPTY_IMPORT_ERROR_KEY,
  type ExternalHandoffCopy,
  SHARED_HANDOFF_COPY,
  useExternalAssistantImport,
} from '@/hooks/useExternalAssistantImport';
import { useFoodMass } from '@/hooks/useFoodMass';
import type { IncomingOpenLink } from '@/hooks/useOpenLinkHandler';
import { useSettings } from '@/hooks/useSettings';
import { useSubModalState, useSubModalVisibility } from '@/hooks/useSubModalVisibility';
import { useTheme } from '@/hooks/useTheme';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import {
  loadFoodLogInstructions,
  logExternalFoods,
  readExternalFoodLog,
} from '@/services/externalFoodLog';
import {
  type ExternalFoodLogPendingPicks,
  materializeExternalFoodReplacements,
  previewExternalFoodReplacement,
} from '@/services/externalFoodLogReplacement';
import {
  FOOD_NAME_MAX,
  type FoodLogParseError,
  GRAMS_RANGE,
  MAX_FOOD_LOG_BYTES,
  MEAL_NAME_MAX,
} from '@/utils/aiFoodLog/contract';
import {
  canGroupFoods,
  defaultGrouping,
  type FoodLogGrouping,
  type FoodLogIngredient,
  sumIngredients,
} from '@/utils/aiFoodLog/logPlan';
import { localCalendarDayDate } from '@/utils/calendarDate';
import { defaultMealType } from '@/utils/defaultMealType';
import { confirmHaptic } from '@/utils/feedbackHaptics';
import { handleError } from '@/utils/handleError';
import { foodLogBasis, foodLogFromDraft, type IngredientDraft } from '@/utils/ingredientDraft';
import type { MealPlanNutritionPer100g } from '@/utils/mealPlanContract';
import { isPlated, listCardTone } from '@/utils/skin';
import { singleFoodOf } from '@/utils/trackedMealTotals';

import { DatePickerInput } from './DatePickerInput';
import { DatePickerModal } from './DatePickerModal';
import { DraftIngredientDetailsModal } from './DraftIngredientDetailsModal';
import { FullScreenModal } from './FullScreenModal';
import { TimePickerInput } from './TimePickerInput';
import { TimePickerModal } from './TimePickerModal';

const IMPORT_ERROR_KEYS: Record<FoodLogParseError, string> = {
  empty: EMPTY_IMPORT_ERROR_KEY,
  tooLarge: 'food.externalLog.errors.tooLarge',
  notJson: 'food.externalLog.errors.notJson',
  notAnObject: 'food.externalLog.errors.notJson',
  wrongSchema: 'food.externalLog.errors.wrongSchema',
  invalidVersion: 'food.externalLog.errors.wrongSchema',
  newerVersion: 'food.externalLog.errors.newerVersion',
  invalidLog: 'food.externalLog.errors.invalidLog',
  noFoods: 'food.externalLog.errors.noFoods',
};

const HANDOFF_COPY: ExternalHandoffCopy = {
  ...SHARED_HANDOFF_COPY,
  intro: 'food.externalLog.intro',
  steps: [
    'food.externalLog.steps.one',
    'food.externalLog.steps.two',
    'food.externalLog.steps.three',
  ],
  backSection: 'food.externalLog.backSection',
  importFile: 'food.externalLog.importFile',
  noFile: 'food.externalLog.noFile',
  tooLarge: IMPORT_ERROR_KEYS.tooLarge,
  linkError: 'food.externalLog.linkError',
};

type ExternalFoodLogModalProps = {
  visible: boolean;
  onClose: () => void;
  logDate: Date;
  initialMealType?: MealType;
  onLogged?: () => void;
  incoming?: IncomingOpenLink | null;
};

type LogOrigin = { foodId?: string; pendingPick?: UnifiedFoodResult };
type Review = {
  bases: ReadonlyMap<FoodLogIngredient, MealPlanNutritionPer100g>;
  ingredients: FoodLogIngredient[];
  pendingPicks: ExternalFoodLogPendingPicks;
  skippedFoods: number;
  unresolvedNames: string[];
  grouping: FoodLogGrouping;
  date: Date;
  time: Date;
  mealType: MealType;
};

function summaryNameFor(
  ingredients: readonly FoodLogIngredient[],
  groupedMealName: string,
  fallback: string
): string {
  const mealName = groupedMealName.trim();
  if (mealName) {
    return mealName;
  }

  return singleFoodOf(ingredients)?.name ?? fallback;
}

export function ExternalFoodLogModal({
  visible,
  onClose,
  logDate,
  initialMealType,
  onLogged,
  incoming = null,
}: ExternalFoodLogModalProps) {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { intuitiveEatingMode } = useSettings();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const locale = i18n.resolvedLanguage ?? i18n.language;

  const [review, setReview] = useSubModalState<Review | null>(visible, null);
  const [showDatePicker, setShowDatePicker] = useSubModalVisibility(visible);
  const [showTimePicker, setShowTimePicker] = useSubModalVisibility(visible);
  const [isLogging, setIsLogging] = useState(false);
  const [changing, setChanging] = useSubModalState<FoodLogIngredient | null>(visible, null);
  const reviewBusy = isLogging;

  const accept = async (text: string): Promise<string | null> => {
    try {
      const result = await readExternalFoodLog(text);
      if (!result.ok) {
        return t(IMPORT_ERROR_KEYS[result.error]);
      }

      const ids = result.ingredients.flatMap((ingredient) =>
        ingredient.foodId ? [ingredient.foodId] : []
      );
      const foods = await FoodService.getLiveFoodsByIds(ids);
      const bases = new Map<FoodLogIngredient, MealPlanNutritionPer100g>();
      const ingredients = result.ingredients.map((ingredient) => {
        const food = ingredient.foodId ? foods.get(ingredient.foodId) : undefined;
        return food ? { ...ingredient, microsPer100g: food.micros } : ingredient;
      });
      for (const ingredient of ingredients) {
        const food = ingredient.foodId ? foods.get(ingredient.foodId) : undefined;
        if (food) {
          bases.set(ingredient, {
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fat: food.fat,
            fiber: food.fiber,
          });
        }
      }

      const now = new Date();
      setChanging(null);
      setReview({
        ingredients,
        bases,
        pendingPicks: new Map(),
        skippedFoods: result.skippedFoods,
        unresolvedNames: result.unresolvedNames,
        grouping: defaultGrouping(result.ingredients.length, result.log.mealName),
        date: localCalendarDayDate(logDate),
        time: now,
        mealType: result.log.mealType ?? initialMealType ?? defaultMealType(now),
      });
      return null;
    } catch (error) {
      handleError(error, 'ExternalFoodLogModal.accept');
      return t('food.externalLog.errors.lookup');
    }
  };

  const handoff = useExternalAssistantImport({
    buildInstructions: () => loadFoodLogInstructions(locale),
    maxBytes: MAX_FOOD_LOG_BYTES,
    accept,
    copy: HANDOFF_COPY,
    scope: 'ExternalFoodLogModal',
    visible,
    incoming,
  });

  const close = () => {
    handoff.reset();
    setChanging(null);
    onClose();
  };

  const updateReview = (patch: Partial<Review>) =>
    setReview((current) => (current ? { ...current, ...patch } : current));

  const removeFood = (ingredient: FoodLogIngredient) => {
    setChanging(null);
    setReview((current) => {
      if (!current) {
        return current;
      }

      const ingredients = current.ingredients.filter((item) => item !== ingredient);
      const pendingPicks = new Map(current.pendingPicks);
      pendingPicks.delete(ingredient);
      const bases = new Map(current.bases);
      bases.delete(ingredient);
      return ingredients.length === 0 ? null : { ...current, ingredients, pendingPicks, bases };
    });
  };

  const replaceIngredient = async (
    draft: IngredientDraft<LogOrigin>,
    picked: UnifiedFoodResult
  ): Promise<IngredientDraft<LogOrigin> | null> => {
    try {
      const replacement = await previewExternalFoodReplacement(foodLogFromDraft(draft), picked);
      if (!replacement.ok) {
        const messages = {
          perServing: 'food.estimateReview.perServing',
          noNutrition: 'food.estimateReview.noNutrition',
          unsupported: 'food.estimateReview.replaceFailed',
        } as const;
        showSnackbar('error', t(messages[replacement.reason]));
        return null;
      }

      return {
        name: replacement.ingredient.name,
        grams: draft.grams,
        nutritionPer100g: replacement.nutritionPer100g,
        microsPer100g: replacement.microsPer100g,
        origin: { foodId: replacement.ingredient.foodId, pendingPick: replacement.pendingPick },
        sourceLabel: sourceLabel(replacement.ingredient.foodId, replacement.pendingPick),
      };
    } catch (error) {
      handleError(error, 'ExternalFoodLogModal.replaceIngredient', { showSnackbar: false });
      showSnackbar('error', t('food.estimateReview.replaceFailed'));
      return null;
    }
  };

  const applyIngredient = (target: FoodLogIngredient, draft: IngredientDraft<LogOrigin>) => {
    setChanging(null);
    setReview((current) => {
      if (!current?.ingredients.includes(target)) {
        return current;
      }

      const ingredient = foodLogFromDraft(draft);
      const pendingPicks = new Map(current.pendingPicks);
      pendingPicks.delete(target);
      if (draft.origin?.pendingPick) {
        pendingPicks.set(ingredient, draft.origin.pendingPick);
      }

      const bases = new Map(current.bases);
      bases.delete(target);
      bases.set(ingredient, draft.nutritionPer100g);
      return {
        ...current,
        ingredients: current.ingredients.map((item) => (item === target ? ingredient : item)),
        pendingPicks,
        bases,
      };
    });
  };

  const log = async () => {
    if (!review || isLogging || changing) {
      return;
    }

    setIsLogging(true);
    try {
      const ingredients = await materializeExternalFoodReplacements(
        review.ingredients,
        review.pendingPicks
      );
      await logExternalFoods({
        ingredients,
        date: review.date,
        time: review.time,
        mealType: review.mealType,
        grouping: review.grouping,
      });
      confirmHaptic();
      onLogged?.();
      close();
    } catch (error) {
      handleError(error, 'ExternalFoodLogModal.log');
      showSnackbar('error', t('food.externalLog.review.logError'));
    } finally {
      setIsLogging(false);
    }
  };

  const textStyle = (color: string, size: number) => ({ color, fontSize: size });

  const sourceLabel = (foodId?: string, picked?: UnifiedFoodResult) => {
    if (foodId) {
      return t('food.estimateReview.yourFood');
    }

    if (!picked) {
      return t('food.estimateReview.estimate');
    }

    const sources = { openfood: 'Open Food Facts', cnf: 'CNF', usda: 'USDA' };
    if (picked.source === 'openfood' || picked.source === 'cnf' || picked.source === 'usda') {
      return t('food.externalMealPlan.verified', { source: sources[picked.source] });
    }

    return t('food.estimateReview.estimate');
  };

  const renderIngredients = (current: Review, disabled: boolean) => (
    <IngredientReviewList
      disabled={disabled}
      blurAmount={intuitiveEatingMode}
      items={current.ingredients.map((ingredient, index) => ({
        key: `${ingredient.name}-${index}`,
        name: ingredient.name,
        amount: formatMass(ingredient.grams),
        details: (
          <Text className="text-xs tabular-nums text-text-secondary">
            {intuitiveEatingMode
              ? sourceLabel(ingredient.foodId, current.pendingPicks.get(ingredient))
              : t('common.joinDot', {
                  first: formatEnergyWithUnit(ingredient.kcal),
                  second: sourceLabel(ingredient.foodId, current.pendingPicks.get(ingredient)),
                })}
          </Text>
        ),
        changeTestID: `external-log-change-${index}`,
        onChange: () => setChanging(ingredient),
      }))}
    />
  );

  const renderReview = (current: Review) => {
    const { ingredients, grouping } = current;
    const plated = isPlated(theme.skin);
    const disabled = isLogging || changing !== null;
    const totals = sumIngredients(ingredients);
    const canGroup = canGroupFoods(ingredients.length);
    const summaryName = summaryNameFor(
      ingredients,
      canGroup && grouping.group ? grouping.mealName : '',
      t('food.externalLog.review.totalLabel')
    );

    return (
      <View className="gap-6 px-4 pb-6 pt-4">
        <Text style={textStyle(theme.colors.text.secondary, theme.typography.fontSize.base)}>
          {t('food.externalLog.review.intro')}
        </Text>

        <AiOutputNotice kind="estimate" />

        <FoodInfoCard
          food={{
            name: summaryName,
            category: t('food.externalLog.review.foodCount', { count: ingredients.length }),
            calories: totals.kcal,
            protein: totals.protein,
            carbs: totals.carbs,
            fat: totals.fat,
            source: 'ai',
          }}
          intuitiveMode={intuitiveEatingMode}
        />

        {plated ? (
          <PlatedBandCard
            title={t('food.externalLog.review.foodsLabel')}
            tone={listCardTone(0)}
            plateTone={listCardTone(0)}
            leading={
              <IconBadge
                icon={Utensils}
                tone="paper"
                color={theme.colors.accent.primary}
                backgroundColor={theme.colors.accent.primary10}
                radius={theme.borderRadius.control}
              />
            }
          >
            <View className="px-3 py-1">{renderIngredients(current, disabled)}</View>
          </PlatedBandCard>
        ) : (
          <View className="gap-2">
            <SectionLabel>{t('food.externalLog.review.foodsLabel')}</SectionLabel>
            <GenericCard variant="flat">
              <View className="px-3 py-1">{renderIngredients(current, disabled)}</View>
            </GenericCard>
          </View>
        )}

        {current.unresolvedNames.length > 0 ? (
          <Text style={textStyle(theme.colors.status.warning, theme.typography.fontSize.sm)}>
            {t('food.externalLog.review.unresolved', {
              count: current.unresolvedNames.length,
              names: current.unresolvedNames.join(', '),
            })}
          </Text>
        ) : null}
        {current.skippedFoods > 0 ? (
          <Text style={textStyle(theme.colors.status.warning, theme.typography.fontSize.sm)}>
            {t('food.externalLog.review.skipped', { count: current.skippedFoods })}
          </Text>
        ) : null}

        {canGroup ? (
          <View>
            <ToggleInput
              items={[
                {
                  key: 'group',
                  label: t('food.externalLog.review.groupTitle'),
                  subtitle: t('food.externalLog.review.groupSubtitle'),
                  value: grouping.group,
                  onValueChange: (group) => updateReview({ grouping: { ...grouping, group } }),
                },
              ]}
            />
            {grouping.group ? (
              <TextInput
                label={t('food.externalLog.review.mealNameLabel')}
                value={grouping.mealName}
                onChangeText={(mealName) => updateReview({ grouping: { ...grouping, mealName } })}
                placeholder={t('food.externalLog.review.mealNamePlaceholder')}
                maxLength={MEAL_NAME_MAX}
              />
            ) : null}
          </View>
        ) : null}

        <DatePickerInput
          selectedDate={current.date}
          onPress={() => setShowDatePicker(true)}
          label={t('food.foodDetails.date')}
          variant="default"
        />
        <TimePickerInput
          selectedTime={current.time}
          onPress={() => setShowTimePicker(true)}
          variant="default"
        />

        <View>
          <Text
            className="mb-3 text-xs font-semibold"
            style={{ color: theme.colors.text.secondary }}
          >
            {t('meals.mealType')}
          </Text>
          <FilterTabs
            tabs={[
              { id: 'breakfast', label: t('food.meals.breakfast') },
              { id: 'lunch', label: t('food.meals.lunch') },
              { id: 'dinner', label: t('food.meals.dinner') },
              { id: 'snack', label: t('food.meals.snacks') },
              { id: 'other', label: t('food.meals.other') },
            ]}
            activeTab={current.mealType}
            onTabChange={(mealType) => updateReview({ mealType: mealType as MealType })}
            showContainer={false}
            scrollViewContentContainerStyle={{ paddingHorizontal: theme.spacing.padding.zero }}
          />
        </View>

        <Button
          label={t('food.externalLog.review.differentFile')}
          variant="outline"
          width="full"
          disabled={disabled}
          onPress={() => setReview(null)}
        />
      </View>
    );
  };

  const footer = review ? (
    <Button
      label={t('food.externalLog.review.log', { count: review.ingredients.length })}
      variant="accent"
      width="full"
      loading={isLogging}
      disabled={isLogging || changing !== null}
      onPress={log}
    />
  ) : undefined;

  return (
    <FullScreenModal
      visible={visible}
      onClose={close}
      title={t('food.externalLog.title')}
      footer={footer}
      closable={!reviewBusy}
    >
      {review ? (
        renderReview(review)
      ) : (
        <ExternalAssistantHandoff copy={HANDOFF_COPY} handoff={handoff} />
      )}

      <PasteJsonSheet
        {...handoff.pasteSheetProps}
        title={t('food.externalLog.paste.title')}
        subtitle={t('food.externalLog.paste.subtitle')}
        placeholder={t('food.externalLog.paste.placeholder')}
      />

      <DatePickerModal
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        selectedDate={review?.date ?? logDate}
        onDateSelect={(date) => {
          updateReview({ date: localCalendarDayDate(date) });
          setShowDatePicker(false);
        }}
      />
      {changing && review?.ingredients.includes(changing) ? (
        <DraftIngredientDetailsModal
          getLocalFoodId={(origin) => origin.foodId}
          initial={{
            name: changing.name,
            grams: changing.grams,
            nutritionPer100g: review.bases.get(changing) ?? foodLogBasis(changing),
            microsPer100g: changing.microsPer100g,
            origin: { foodId: changing.foodId, pendingPick: review.pendingPicks.get(changing) },
            sourceLabel: sourceLabel(changing.foodId, review.pendingPicks.get(changing)),
          }}
          gramsRange={GRAMS_RANGE}
          maxNameLength={FOOD_NAME_MAX}
          onClose={() => setChanging(null)}
          mealType={review.mealType}
          onReplace={replaceIngredient}
          onApply={(draft) => applyIngredient(changing, draft)}
          onRemove={() => removeFood(changing)}
        />
      ) : null}
      <TimePickerModal
        visible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        selectedTime={review?.time ?? logDate}
        title={t('timePicker.selectTime')}
        onTimeSelect={(time) => updateReview({ time })}
      />
    </FullScreenModal>
  );
}

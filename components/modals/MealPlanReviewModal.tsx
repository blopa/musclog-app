import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { AiOutputNotice } from '@/components/ai/AiOutputNotice';
import {
  IngredientReviewList,
  useIngredientDivider,
} from '@/components/nutrition/IngredientReviewList';
import { PlatedBandCard } from '@/components/skin/PlatedBandCard';
import { SkinBox } from '@/components/skin/SkinBox';
import { FormFooter } from '@/components/theme/FormFooter';
import { useDiscardGuard } from '@/hooks/useDiscardGuard';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useIntakeMask } from '@/hooks/useIntakeMask';
import { type MealReviewEdit, useMealReviewFoods } from '@/hooks/useMealReviewFoods';
import { useTheme } from '@/hooks/useTheme';
import { rememberReviewPicks } from '@/services/reviewPicks';
import { handleError } from '@/utils/handleError';
import type { PreparedMealPlan, PreparedMealPlanMeal } from '@/utils/nutritionAI';
import { isPlated, listCardTone } from '@/utils/skin';
import { trackedMealTotals } from '@/utils/trackedMealTotals';

import { DiscardChangesModal } from './DiscardChangesModal';
import { FullScreenModal } from './FullScreenModal';
import { useReviewItems } from './MealReviewFoodList';
import { MealRowEditorModal } from './MealRowEditorModal';

const NO_EDIT: MealReviewEdit = {};

type MealReviewProps = {
  meal: PreparedMealPlanMeal;
  edit: MealReviewEdit;
  onEdit: (patch: MealReviewEdit) => void;
  disabled: boolean;
};

function MealFoods({ meal, edit, onEdit, disabled }: MealReviewProps) {
  const divider = useIngredientDivider();
  const toItems = useReviewItems();
  const { items, startEdit, editor } = useMealReviewFoods({
    ingredients: meal.ingredients,
    edit,
    onEdit,
  });

  return (
    <>
      <View className="px-4 py-1" style={divider}>
        <IngredientReviewList
          disabled={disabled}
          items={toItems(
            items.map(({ food, name, source }) => ({
              name,
              grams: food.grams,
              kcal: food.kcal,
              source,
            })),
            (index) => startEdit(index)
          )}
        />
      </View>
      {editor ? <MealRowEditorModal {...editor} /> : null}
    </>
  );
}

function PlanMeal({ index, ...props }: MealReviewProps & { index: number }) {
  const { meal, edit } = props;
  const { t } = useTranslation();
  const theme = useTheme();
  const intake = useIntakeMask();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const [isExpanded, setIsExpanded] = useState(false);
  const foods = edit.ingredients ?? meal.ingredients;
  const foodCount = t('meals.generateAI.foodCount', { count: foods.length });
  const Chevron = isExpanded ? ChevronUp : ChevronDown;

  const summary = intake.isHidden
    ? foodCount
    : t('common.joinDot', {
        first: foodCount,
        second: formatEnergyWithUnit(trackedMealTotals(foods).calories),
      });
  const plated = isPlated(theme.skin);

  const toggle = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        plated ? t('common.joinDot', { first: meal.name, second: summary }) : undefined
      }
      accessibilityState={{ expanded: isExpanded }}
      onPress={() => setIsExpanded((expanded) => !expanded)}
      className="flex-row items-center gap-3 p-4 active:opacity-70"
    >
      <View className="min-w-0 flex-1 gap-1">
        {plated ? null : (
          <Text className="text-base font-semibold text-text-primary">{meal.name}</Text>
        )}
        <Text
          className={`text-sm tabular-nums ${plated ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}
        >
          {summary}
        </Text>
      </View>
      <View className="shrink-0">
        <Chevron size={theme.iconSize.md} color={theme.colors.text.secondary} />
      </View>
    </Pressable>
  );

  if (plated) {
    return (
      <PlatedBandCard
        tone={listCardTone(index)}
        plateTone={listCardTone(index)}
        title={meal.name}
        ruled
      >
        {toggle}
        {isExpanded ? <MealFoods {...props} /> : null}
      </PlatedBandCard>
    );
  }

  return (
    <SkinBox className="rounded-card bg-bg-card">
      {toggle}
      {isExpanded ? <MealFoods {...props} /> : null}
    </SkinBox>
  );
}

type MealPlanReviewModalProps = {
  draft: PreparedMealPlan;
  onClose: () => void;
  onSave: (plan: PreparedMealPlan) => Promise<void>;
};

export function MealPlanReviewModal({ draft, onClose, onSave }: MealPlanReviewModalProps) {
  const { t } = useTranslation();
  const [edits, setEdits] = useState<Record<number, MealReviewEdit>>({});
  const [isSaving, setIsSaving] = useState(false);
  const guard = useDiscardGuard({
    visible: true,
    isDirty: Object.keys(edits).length > 0,
    onDiscard: onClose,
  });

  const editMeal = (index: number, patch: MealReviewEdit) =>
    setEdits((previous) => ({ ...previous, [index]: { ...previous[index], ...patch } }));

  const handleSave = async () => {
    const meals = draft.meals.map((meal, index) => ({
      ...meal,
      ingredients: edits[index]?.ingredients ?? meal.ingredients,
    }));

    setIsSaving(true);
    try {
      await onSave({ ...draft, meals });
      await rememberReviewPicks(
        meals.map((meal, index) => ({
          ingredients: meal.ingredients,
          changedRows: edits[index]?.changedRows,
        }))
      );

      onClose();
    } catch (error) {
      handleError(error, 'MealPlanReviewModal.save', {
        snackbarMessage: t('coach.plan.saveFailed'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FullScreenModal
      visible
      onClose={guard.requestClose}
      title={t('coach.plan.review')}
      closable={!isSaving}
      footer={
        <FormFooter
          label={t('workouts.aiGeneration.saveButton')}
          onPress={handleSave}
          loading={isSaving}
        />
      }
    >
      <View className="gap-4 px-4 py-6">
        <Text className="text-sm text-text-secondary">
          {t('workouts.aiGeneration.reviewIntro')}
        </Text>
        <AiOutputNotice kind="mealSave" />
        {draft.meals.map((meal, index) => (
          <PlanMeal
            key={`${meal.name}-${index}`}
            index={index}
            meal={meal}
            edit={edits[index] ?? NO_EDIT}
            onEdit={(patch) => editMeal(index, patch)}
            disabled={isSaving}
          />
        ))}
      </View>
      <DiscardChangesModal {...guard.confirmationProps} />
    </FullScreenModal>
  );
}

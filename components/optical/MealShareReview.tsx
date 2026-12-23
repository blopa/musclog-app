import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { DraftIngredientDetailsModal } from '@/components/modals/DraftIngredientDetailsModal';
import { SOURCE_LABELS, useReviewDetails } from '@/components/modals/MealReviewFoodList';
import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import {
  type IngredientReviewItem,
  IngredientReviewList,
} from '@/components/nutrition/IngredientReviewList';
import { TextInput } from '@/components/theme/TextInput';
import { useSnackbar } from '@/context/SnackbarContext';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import {
  type MealShareChange,
  type MealShareDraftFood,
  type MealShareReviewRow,
  reviewMealFromShare,
} from '@/utils/share/mealShareReview';
import type { MealShareEnvelope } from '@/utils/share/shareEnvelope';
import { basisFromTracked } from '@/utils/trackedIngredientDraft';

type ShareOrigin = { foodId?: string };

const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
} as const;

const draftFood = (origin: ShareOrigin | null): MealShareDraftFood => {
  if (origin === null) {
    return { kind: 'custom' };
  }

  return origin.foodId ? { kind: 'local', foodId: origin.foodId } : { kind: 'received' };
};

type MealShareReviewProps = {
  envelope: MealShareEnvelope;
  onEdit: (change: MealShareChange) => void;
  readOnly?: boolean;
};

export function MealShareReview({ envelope, onEdit, readOnly = false }: MealShareReviewProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();
  const joinDetails = useReviewDetails();
  const [name, setName] = useKeyedState(() => envelope.summary.name, [envelope.rootId]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const review = useMemo(() => reviewMealFromShare(envelope), [envelope]);
  const editing = review.rows.find((row) => row.id === editingId);
  const knownGrams = review.rows.every((row) => row.grams !== undefined);
  const totalGrams = review.rows.reduce((sum, row) => sum + (row.grams ?? 0), 0);

  const amountOf = (row: MealShareReviewRow) => {
    if (row.grams !== undefined) {
      return formatMass(row.grams);
    }

    const amount = formatRoundedDecimal(row.amount, 2);

    return row.unit === 'portion'
      ? t('opticalTransfer.share.amountPortions', { amount, portion: row.portionName ?? '' })
      : t('opticalTransfer.share.amountServings', { amount });
  };

  const items = review.rows.map((row): IngredientReviewItem => ({
    key: row.id,
    name: row.name,
    amount: amountOf(row),
    details: intuitiveEatingMode ? undefined : (
      <Text className="text-xs tabular-nums text-text-secondary">
        {joinDetails([formatEnergyWithUnit(row.calories)])}
      </Text>
    ),
    onChange: row.editable && !readOnly ? () => setEditingId(row.id) : undefined,
    changeTestID: `meal-share-edit-${row.id}`,
  }));

  const replaceWith = async (
    draft: IngredientDraft<ShareOrigin>,
    pick: UnifiedFoodResult
  ): Promise<IngredientDraft<ShareOrigin> | null> => {
    try {
      const result = await ingredientFromPickedFood(
        { name: draft.name, grams: draft.grams, kcal: 0, protein: 0, carbs: 0, fat: 0 },
        pick
      );
      if (!result.ok) {
        showSnackbar('error', t(REFUSED_PICKS[result.reason]));

        return null;
      }

      return {
        name: pick.name || result.ingredient.name,
        grams: draft.grams,
        nutritionPer100g: basisFromTracked(result.ingredient),
        origin: { foodId: result.ingredient.foodId },
        sourceLabel: t(SOURCE_LABELS.yours.labelKey),
      };
    } catch (error) {
      handleError(error, 'MealShareReview.replace', { showSnackbar: false });
      showSnackbar('error', t('food.estimateReview.replaceFailed'));

      return null;
    }
  };

  const apply = (rowId: string, draft: IngredientDraft<ShareOrigin>) => {
    setEditingId(null);
    onEdit({
      type: 'update',
      rowId,
      draft: {
        name: draft.name,
        grams: draft.grams,
        nutritionPer100g: draft.nutritionPer100g,
        microsPer100g: draft.microsPer100g,
        volume: draft.volume,
        food: draftFood(draft.origin),
      },
    });
  };

  return (
    <View className="gap-6">
      <TextInput
        label={t('food.createMeal.mealName')}
        value={name}
        onChangeText={(next) => {
          setName(next);
          onEdit({ type: 'rename', name: next });
        }}
        editable={!readOnly}
      />

      <FoodInfoCard
        food={{
          name: review.name,
          category: knownGrams
            ? t('common.joinDot', {
                first: t('meals.generateAI.foodCount', { count: review.rows.length }),
                second: formatMass(totalGrams),
              })
            : t('meals.generateAI.foodCount', { count: review.rows.length }),
          calories: review.totals.calories,
          protein: review.totals.protein,
          carbs: review.totals.carbs,
          fat: review.totals.fat,
        }}
        showName={false}
        showChart={false}
        intuitiveMode={intuitiveEatingMode}
      />

      {review.description ? (
        <Text className="text-sm text-text-secondary">{review.description}</Text>
      ) : null}

      <IngredientReviewCard title={t('food.quickTrackMeal.ingredients')}>
        <IngredientReviewList items={items} blurAmount={intuitiveEatingMode} />
      </IngredientReviewCard>

      {review.hasImage ? (
        <Text className="text-sm text-text-secondary">{t('opticalTransfer.share.hasPhoto')}</Text>
      ) : null}

      {editing?.nutritionPer100g && editing.grams !== undefined ? (
        <DraftIngredientDetailsModal<ShareOrigin>
          key={editing.id}
          initial={{
            name: editing.name,
            grams: editing.grams,
            nutritionPer100g: editing.nutritionPer100g,
            microsPer100g: editing.microsPer100g,
            origin: {},
            sourceLabel: '',
          }}
          onClose={() => setEditingId(null)}
          onApply={(draft) => apply(editing.id, draft)}
          onRemove={
            review.rows.length > 1
              ? () => {
                  setEditingId(null);
                  onEdit({ type: 'remove', rowId: editing.id });
                }
              : undefined
          }
          onReplace={replaceWith}
          gramsRange={GRAMS_RANGE}
          maxNameLength={FOOD_NAME_MAX}
          searchQuery={editing.name}
          getLocalFoodId={(origin) => origin.foodId}
        />
      ) : null}
    </View>
  );
}

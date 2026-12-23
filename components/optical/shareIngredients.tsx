import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';

import {
  DraftIngredientDetailsModal,
  type DraftIngredientWording,
} from '@/components/modals/DraftIngredientDetailsModal';
import { SOURCE_LABELS } from '@/components/modals/MealReviewFoodList';
import type { IngredientReviewItem } from '@/components/nutrition/IngredientReviewList';
import { useSnackbar } from '@/context/SnackbarContext';
import { FoodService } from '@/database/services/FoodService';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useFormatAppNumber } from '@/hooks/useFormatAppNumber';
import { useSettings } from '@/hooks/useSettings';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { ingredientFromPickedFood } from '@/services/pickedFoodIngredient';
import { FOOD_NAME_MAX, GRAMS_RANGE } from '@/utils/aiFoodLog/contract';
import { handleError } from '@/utils/handleError';
import type { IngredientDraft } from '@/utils/ingredientDraft';
import type {
  ShareDraftFood,
  ShareFoodDraft,
  ShareReviewRow,
} from '@/utils/share/shareReviewFoods';
import { basisFromTracked } from '@/utils/trackedIngredientDraft';

type ShareOrigin = { foodId?: string };

const REFUSED_PICKS = {
  perServing: 'food.estimateReview.perServing',
  noNutrition: 'food.estimateReview.noNutrition',
} as const;

const draftFood = (origin: ShareOrigin | null): ShareDraftFood => {
  if (origin === null) {
    return { kind: 'custom' };
  }

  return origin.foodId ? { kind: 'local', foodId: origin.foodId } : { kind: 'received' };
};

export function useShareIngredientItems() {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { formatRoundedDecimal } = useFormatAppNumber();
  const { intuitiveEatingMode } = useSettings();

  const amountOf = (row: ShareReviewRow) => {
    if (row.grams !== undefined) {
      return formatMass(row.grams);
    }

    const amount = formatRoundedDecimal(row.amount, 2);

    return row.unit === 'portion'
      ? t('opticalTransfer.share.amountPortions', { amount, portion: row.portionName ?? '' })
      : t('opticalTransfer.share.amountServings', { amount });
  };

  return (
    rows: readonly ShareReviewRow[],
    changeTestIdPrefix: string,
    onEdit?: (rowId: string) => void
  ): IngredientReviewItem[] =>
    rows.map((row) => ({
      key: row.id,
      name: row.name,
      amount: amountOf(row),
      details: intuitiveEatingMode ? undefined : (
        <Text className="text-xs tabular-nums text-text-secondary">
          {formatEnergyWithUnit(row.calories)}
        </Text>
      ),
      onChange: row.editable && onEdit ? () => onEdit(row.id) : undefined,
      changeTestID: `${changeTestIdPrefix}-${row.id}`,
    }));
}

type ShareIngredientModalProps = {
  row: ShareReviewRow | undefined;
  onClose: () => void;
  onApply: (rowId: string, draft: ShareFoodDraft) => void;
  onRemove?: (rowId: string) => void;
  wording?: DraftIngredientWording;
};

export function ShareIngredientModal({
  row,
  onClose,
  onApply,
  onRemove,
  wording,
}: ShareIngredientModalProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();

  if (!row?.nutritionPer100g || row.grams === undefined) {
    return null;
  }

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

      const { foodId } = result.ingredient;
      const food = foodId ? (await FoodService.getLiveFoodsByIds([foodId])).get(foodId) : undefined;

      return {
        name: pick.name || result.ingredient.name,
        grams: draft.grams,
        nutritionPer100g: basisFromTracked(result.ingredient),
        microsPer100g: food?.micros,
        origin: { foodId },
        sourceLabel: t(SOURCE_LABELS.yours.labelKey),
      };
    } catch (error) {
      handleError(error, 'ShareIngredientModal.replace', { showSnackbar: false });
      showSnackbar('error', t('food.estimateReview.replaceFailed'));

      return null;
    }
  };

  return (
    <DraftIngredientDetailsModal<ShareOrigin>
      key={row.id}
      initial={{
        name: row.name,
        grams: row.grams,
        nutritionPer100g: row.nutritionPer100g,
        microsPer100g: row.microsPer100g,
        origin: {},
        sourceLabel: '',
      }}
      wording={wording}
      onClose={onClose}
      onApply={(draft) => {
        onClose();
        onApply(row.id, {
          name: draft.name,
          grams: draft.grams,
          nutritionPer100g: draft.nutritionPer100g,
          microsPer100g: draft.microsPer100g,
          volume: draft.volume,
          food: draftFood(draft.origin),
        });
      }}
      onRemove={
        onRemove
          ? () => {
              onClose();
              onRemove(row.id);
            }
          : undefined
      }
      onReplace={replaceWith}
      gramsRange={GRAMS_RANGE}
      maxNameLength={FOOD_NAME_MAX}
      searchQuery={row.name}
      getLocalFoodId={(origin) => origin.foodId}
    />
  );
}

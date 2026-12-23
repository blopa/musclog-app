import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { MEAL_TYPES } from '@/components/nutrition/foodTypes';
import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useSettings } from '@/hooks/useSettings';
import { formatLocalCalendarDayNumericIntl, parseLocalCalendarDate } from '@/utils/calendarDate';
import { type DayShareChange, reviewDayFromShare } from '@/utils/share/nutritionDayShareReview';
import type { NutritionDayShareEnvelope } from '@/utils/share/shareEnvelope';

import { ShareIngredientModal, useShareIngredientItems } from './shareIngredients';

type NutritionDayShareReviewProps = {
  envelope: NutritionDayShareEnvelope;
  onEdit: (change: DayShareChange) => void;
  readOnly?: boolean;
};

export function NutritionDayShareReview({
  envelope,
  onEdit,
  readOnly = false,
}: NutritionDayShareReviewProps) {
  const { i18n, t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { intuitiveEatingMode } = useSettings();
  const ingredientItems = useShareIngredientItems();
  const [editingId, setEditingId] = useState<string | null>(null);
  const review = useMemo(() => reviewDayFromShare(envelope), [envelope]);
  const count = t('opticalTransfer.share.dayEntryCount', { count: review.rows.length });
  const totalGrams = review.rows.reduce((sum, row) => sum + (row.grams ?? 0), 0);
  const titleOf = (mealType: string) =>
    t(MEAL_TYPES.find(({ type }) => type === mealType)?.titleKey ?? 'food.meals.other');

  return (
    <View className="gap-6">
      <FoodInfoCard
        food={{
          name: formatLocalCalendarDayNumericIntl(
            parseLocalCalendarDate(review.dayKey),
            i18n.resolvedLanguage ?? i18n.language
          ),
          category: review.rows.every((row) => row.grams !== undefined)
            ? t('common.joinDot', { first: count, second: formatMass(totalGrams) })
            : count,
          ...review.totals,
        }}
        showChart={false}
        intuitiveMode={intuitiveEatingMode}
      />

      {review.blocks.map((block) => (
        <IngredientReviewCard
          key={block.key}
          title={block.mealName ?? titleOf(block.mealType)}
          subtitle={block.mealName ? titleOf(block.mealType) : undefined}
        >
          <IngredientReviewList
            items={ingredientItems(
              block.rows,
              'day-share-edit',
              readOnly ? undefined : setEditingId
            )}
            blurAmount={intuitiveEatingMode}
          />
        </IngredientReviewCard>
      ))}

      {review.timesUnknown ? (
        <Text className="text-sm text-text-secondary">
          {t('opticalTransfer.share.dayTimesUnknown')}
        </Text>
      ) : null}

      <ShareIngredientModal
        row={review.rows.find((row) => row.id === editingId)}
        wording="dayEntry"
        onClose={() => setEditingId(null)}
        onApply={(rowId, draft) => onEdit({ type: 'update', rowId, draft })}
        onRemove={review.rows.length > 1 ? (rowId) => onEdit({ type: 'remove', rowId }) : undefined}
      />
    </View>
  );
}

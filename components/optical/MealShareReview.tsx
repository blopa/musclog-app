import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodInfoCard } from '@/components/cards/FoodInfoCard';
import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import { IngredientReviewList } from '@/components/nutrition/IngredientReviewList';
import { TextInput } from '@/components/theme/TextInput';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useKeyedState } from '@/hooks/useKeyedState';
import { useSettings } from '@/hooks/useSettings';
import { type MealShareChange, reviewMealFromShare } from '@/utils/share/mealShareReview';
import type { MealShareEnvelope } from '@/utils/share/shareEnvelope';

import { mealShareFood } from './mealShareFood';
import { ShareIngredientModal, useShareIngredientItems } from './shareIngredients';

type MealShareReviewProps = {
  envelope: MealShareEnvelope;
  onEdit: (change: MealShareChange) => void;
  readOnly?: boolean;
};

export function MealShareReview({ envelope, onEdit, readOnly = false }: MealShareReviewProps) {
  const { t } = useTranslation();
  const { formatMass } = useFoodMass();
  const { intuitiveEatingMode } = useSettings();
  const ingredientItems = useShareIngredientItems();
  const [name, setName] = useKeyedState(() => envelope.summary.name, [envelope.rootId]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const review = useMemo(() => reviewMealFromShare(envelope), [envelope]);
  const items = ingredientItems(
    review.rows,
    'meal-share-edit',
    readOnly ? undefined : setEditingId
  );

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
        food={mealShareFood(review, t, formatMass)}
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

      <ShareIngredientModal
        row={review.rows.find((row) => row.id === editingId)}
        onClose={() => setEditingId(null)}
        onApply={(rowId, draft) => onEdit({ type: 'update', rowId, draft })}
        onRemove={review.rows.length > 1 ? (rowId) => onEdit({ type: 'remove', rowId }) : undefined}
      />
    </View>
  );
}

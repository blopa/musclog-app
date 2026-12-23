import { Repeat, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { FoodNutritionSectionCard } from '@/components/cards/FoodNutritionSectionCard';
import EditFoodModal from '@/components/modals/EditFoodModal';
import { FoodSearchModal } from '@/components/modals/FoodSearchModal';
import { IngredientReviewCard } from '@/components/nutrition/IngredientReviewCard';
import {
  type IngredientReviewItem,
  IngredientReviewList,
} from '@/components/nutrition/IngredientReviewList';
import { TextButton } from '@/components/theme/TextButton';
import { useSnackbar } from '@/context/SnackbarContext';
import { useFoodMass } from '@/hooks/useFoodMass';
import { useSettings } from '@/hooks/useSettings';
import type { UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { REFUSED_PICKS, savePickedFood } from '@/services/pickedFoodIngredient';
import { FOOD_NAME_MAX } from '@/utils/aiFoodLog/contract';
import type { FoodEditUpdates } from '@/utils/foodEditForm';
import { handleError } from '@/utils/handleError';
import { type FoodShareChange, reviewFoodFromShare } from '@/utils/share/foodShareReview';
import type { FoodShareEnvelope } from '@/utils/share/shareEnvelope';

type FoodShareReviewProps = {
  envelope: FoodShareEnvelope;
  onEdit: (change: FoodShareChange | { type: 'useShared' }) => void;
  usingOwnFood?: boolean;
  readOnly?: boolean;
};

type FoodSharePanel = 'edit' | 'search' | null;

type FoodShareModalProps = {
  panel: FoodSharePanel;
  review: ReturnType<typeof reviewFoodFromShare>;
  onClose: () => void;
  onSaveDraft: (updates: FoodEditUpdates) => void;
  onFoodPicked: (pick: UnifiedFoodResult) => void;
};

function FoodShareModal({
  panel,
  review,
  onClose,
  onSaveDraft,
  onFoodPicked,
}: FoodShareModalProps) {
  if (panel === 'edit') {
    return (
      <EditFoodModal
        mode="draft"
        visible
        food={{ name: review.name, ...review.nutrients, micros: review.micros, isFavorite: false }}
        servingBasis={review.basis}
        maxNameLength={FOOD_NAME_MAX}
        onClose={onClose}
        onSaveDraft={onSaveDraft}
      />
    );
  }

  return panel === 'search' ? (
    <FoodSearchModal
      visible
      initialQuery={review.name}
      onClose={onClose}
      onFoodPicked={onFoodPicked}
    />
  ) : null;
}

export function FoodShareReview({
  envelope,
  onEdit,
  usingOwnFood = false,
  readOnly = false,
}: FoodShareReviewProps) {
  const { t } = useTranslation();
  const { showSnackbar } = useSnackbar();
  const { formatMass } = useFoodMass();
  const { intuitiveEatingMode } = useSettings();
  const [panel, setPanel] = useState<FoodSharePanel>(null);
  const review = reviewFoodFromShare(envelope);
  const basis = t(
    review.basis === 'per_serving'
      ? 'opticalTransfer.share.foodPerServing'
      : 'opticalTransfer.share.foodPer100g'
  );
  const origin = usingOwnFood ? t('food.estimateReview.yourFood') : review.brand;
  const { micros } = review;
  const editable = !readOnly && !usingOwnFood;

  const portions = review.portions.map((portion, index): IngredientReviewItem => ({
    key: `${portion.name}-${index}`,
    name: portion.name,
    amount: portion.gramWeight === undefined ? '' : formatMass(portion.gramWeight),
  }));

  const takeOwnFood = async (pick: UnifiedFoodResult) => {
    setPanel(null);
    try {
      const food = await savePickedFood(pick);
      if (food === 'noNutrition') {
        showSnackbar('error', t(REFUSED_PICKS.noNutrition));

        return;
      }

      if (!food) {
        throw new Error('Picked food could not be saved');
      }

      onEdit({
        type: 'useOwn',
        food: {
          id: food.id,
          name: food.name ?? pick.name,
          brand: food.brand || undefined,
          basis: food.resolvedNutritionBasis,
          nutrients: {
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fat: food.fat,
            fiber: food.fiber,
          },
        },
      });
    } catch (error) {
      handleError(error, 'FoodShareReview.useOwnFood', { showSnackbar: false });
      showSnackbar('error', t('food.estimateReview.replaceFailed'));
    }
  };

  return (
    <View>
      <FoodNutritionSectionCard
        food={{
          name: review.name,
          category: origin ? t('common.joinDot', { first: origin, second: basis }) : basis,
          ...review.nutrients,
        }}
        canEdit={editable}
        mode="food"
        onEditPress={() => setPanel('edit')}
        nutritionalData={{
          fiber: review.nutrients.fiber,
          saturatedFat: micros?.saturatedFat ?? 0,
          sodium: micros?.sodium ?? 0,
          sugar: micros?.sugar,
          alcohol: micros?.alcohol,
          potassium: micros?.potassium,
          magnesium: micros?.magnesium,
          zinc: micros?.zinc,
        }}
        servingSize={review.basis === 'per_serving' ? 1 : 100}
        servingBasis={review.basis}
        isLoadingDetails={false}
        intuitiveMode={intuitiveEatingMode}
      />

      <View className="mt-6 gap-6">
        {review.description ? (
          <Text className="text-sm text-text-secondary">{review.description}</Text>
        ) : null}

        {portions.length > 0 ? (
          <IngredientReviewCard title={t('food.newCustomFood.portionSizes')}>
            <IngredientReviewList items={portions} />
          </IngredientReviewCard>
        ) : null}

        {review.hasImage ? (
          <Text className="text-sm text-text-secondary">{t('opticalTransfer.share.hasPhoto')}</Text>
        ) : null}

        {readOnly ? null : (
          <TextButton
            label={t(
              usingOwnFood
                ? 'opticalTransfer.share.useSharedFood'
                : 'opticalTransfer.share.useOwnFood'
            )}
            icon={usingOwnFood ? Undo2 : Repeat}
            align="center"
            onPress={() => {
              if (usingOwnFood) {
                onEdit({ type: 'useShared' });
              } else {
                setPanel('search');
              }
            }}
          />
        )}
      </View>

      <FoodShareModal
        panel={panel}
        review={review}
        onClose={() => setPanel(null)}
        onSaveDraft={(updates) => onEdit({ type: 'update', updates })}
        onFoodPicked={(pick) => void takeOwnFood(pick)}
      />
    </View>
  );
}

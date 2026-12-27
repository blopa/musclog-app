import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';

import { type FoodSearchItem, FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { Button } from '@/components/theme/Button';
import { MealType } from '@/database/models';
import { useLocalFoodResult } from '@/hooks/useLocalFoodResult';
import { useRecentFoodHistory } from '@/hooks/useRecentFoodHistory';
import { useTheme } from '@/hooks/useTheme';
import { inBackground } from '@/utils/inBackground';

import { FullScreenModal } from './FullScreenModal';

type RecentNutritionHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  onFoodClick: (food: FoodSearchItem) => void;
  portion100gName?: string;
  mealType?: MealType;
};

export function RecentNutritionHistoryModal({
  visible,
  onClose,
  onFoodClick,
  portion100gName = '100g',
  mealType,
}: RecentNutritionHistoryModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const localFoodResult = useLocalFoodResult();
  const { entries, isLoading, isLoadingMore, hasMore, loadMore } = useRecentFoodHistory(
    visible,
    mealType
  );

  const foods = useMemo(
    () =>
      entries.map((item) => ({
        ...localFoodResult(item.food, portion100gName),
        lastGramWeight: item.lastGramWeight,
      })),
    [entries, localFoodResult, portion100gName]
  );

  const renderRecentFoods = () => {
    if (isLoading) {
      return (
        <View className="items-center justify-center py-8">
          <ActivityIndicator size="small" color={theme.colors.accent.primary} />
        </View>
      );
    }

    if (foods.length > 0) {
      return (
        <>
          {foods.map((food, index) => (
            <FoodSearchItemCard
              key={food.id}
              index={index}
              food={food}
              onAddPress={() => onFoodClick(food)}
            />
          ))}
        </>
      );
    }

    return (
      <View className="py-8 text-center">
        <Text className="text-center text-text-tertiary">{t('foodSearch.noRecentFoods')}</Text>
      </View>
    );
  };

  return (
    <FullScreenModal
      visible={visible}
      onClose={onClose}
      title={t('foodSearch.recentHistory')}
      scrollable={false}
    >
      <View className="flex-1">
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            padding: theme.spacing.padding.base,
            paddingBottom: theme.size['20'],
          }}
        >
          <View className="gap-1.5">{renderRecentFoods()}</View>

          {hasMore ? (
            <View className="items-center pt-6">
              <Button
                label={t(isLoadingMore ? 'common.loading' : 'common.loadMore')}
                variant="outline"
                size="sm"
                width="auto"
                disabled={isLoadingMore}
                onPress={() => inBackground(loadMore(), 'RecentNutritionHistoryModal.loadMore')}
              />
            </View>
          ) : null}
        </ScrollView>
      </View>
    </FullScreenModal>
  );
}

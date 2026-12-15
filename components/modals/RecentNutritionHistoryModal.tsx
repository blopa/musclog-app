import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ImageSourcePropType, ScrollView, Text, View } from 'react-native';

import { FoodSearchItemCard } from '@/components/cards/FoodSearchItemCard';
import { Button } from '@/components/theme/Button';
import { MealType } from '@/database/models';
import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useKeyedState } from '@/hooks/useKeyedState';
import { type UseMealsResultBasic } from '@/hooks/useMeals';
import { useNutritionLogs } from '@/hooks/useNutritionLogs';
import { useSettings } from '@/hooks/useSettings';
import { useTheme } from '@/hooks/useTheme';
import { type UnifiedFoodResult } from '@/hooks/useUnifiedFoodSearch';
import { resolveRoundedPer100gCaloriesForDisplay } from '@/utils/inferCaloriesFromMacros';
import { gramsToDisplay } from '@/utils/unitConversion';
import { getMassUnitI18nKey } from '@/utils/units';

import { FullScreenModal } from './FullScreenModal';

const RECENT_FOODS_PAGE_SIZE = 50;

type FoodItem = UnifiedFoodResult & {
  iconName?: string;
  iconColor?: string;
  iconBgColor?: string;
  image?: ImageSourcePropType;
  grade?: string;
  gradeColor?: string;
  lastGramWeight?: number;
};

type RecentNutritionHistoryModalProps = {
  visible: boolean;
  onClose: () => void;
  onFoodClick: (food: FoodItem) => void;
  portion100gName?: string;
  mealType?: MealType;
  intuitiveMode?: boolean;
};

export function RecentNutritionHistoryModal({
  visible,
  onClose,
  onFoodClick,
  portion100gName = '100g',
  mealType,
  intuitiveMode = false,
}: RecentNutritionHistoryModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const { units } = useSettings();
  const [limit, setLimit] = useKeyedState<number>(
    () => RECENT_FOODS_PAGE_SIZE,
    [visible, mealType]
  );
  const { recentFoods: recentFoodsRaw, isLoading } = useNutritionLogs({
    mode: 'recent',
    mealType,
    visible,
    enableReactivity: true,
    initialLimit: limit,
  }) as UseMealsResultBasic & { recentFoods: any[] };

  const foods = useMemo(() => {
    return (recentFoodsRaw || []).map((item) => {
      const food = item.food;

      return {
        id: food.id,
        name: food.name ?? '',
        description: t('food.descriptionFormat', {
          brand: food.brand || t('foodSearch.customFoodLabel'),
          calories: formatEnergyWithUnit(
            resolveRoundedPer100gCaloriesForDisplay({
              calories: food.calories,
              protein: food.protein,
              carbs: food.carbs,
              fat: food.fat,
              fiber: food.fiber,
            })
          ),
          amount: units === 'imperial' ? Math.round(gramsToDisplay(100, units)) : 100,
          unit: t(getMassUnitI18nKey(units)),
        }),
        brand: food.brand,
        serving_size: portion100gName,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber,
        imageUrl: food.imageUrl,
        source: 'local',
        iconName: 'utensils-crossed',
        iconColor: theme.colors.accent.primary,
        iconBgColor: theme.colors.accent.primary10,
        lastGramWeight: item.lastGramWeight,
        _raw: food,
      } as FoodItem;
    });
  }, [
    recentFoodsRaw,
    t,
    formatEnergyWithUnit,
    units,
    theme.colors.accent.primary,
    theme.colors.accent.primary10,
    portion100gName,
  ]);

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
              intuitiveMode={intuitiveMode}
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

          {foods.length >= limit ? (
            <View className="items-center pt-6">
              <Button
                label={t(isLoading ? 'common.loading' : 'common.loadMore')}
                variant="outline"
                size="sm"
                width="auto"
                disabled={isLoading}
                onPress={() => setLimit(limit + RECENT_FOODS_PAGE_SIZE)}
              />
            </View>
          ) : null}
        </ScrollView>
      </View>
    </FullScreenModal>
  );
}

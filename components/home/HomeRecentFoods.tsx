import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { AnimatedContent } from '@/components/theme/AnimatedContent';
import { Button } from '@/components/theme/Button';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { WorkoutFoodEmptyState } from '@/components/WorkoutFoodEmptyState';
import type { UseNutritionLogsResultRecentLogs } from '@/hooks/useNutritionLogs';
import { useTheme } from '@/hooks/useTheme';

export type HomeRecentFoodEntry = UseNutritionLogsResultRecentLogs['recentNutritionLogs'][number];

type HomeRecentFoodsProps = {
  entries: HomeRecentFoodEntry[];
  isLoading: boolean;
  intuitiveMode: boolean;
  onAddFood: () => void;
  onSelectEntry: (entry: HomeRecentFoodEntry) => void;
};

export function HomeRecentFoods({
  entries,
  isLoading,
  intuitiveMode,
  onAddFood,
  onSelectEntry,
}: HomeRecentFoodsProps) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <View className="gap-3">
        {[1, 2].map((i) => (
          <View key={i} className="flex-row items-center gap-4 rounded-card bg-bg-tint p-5">
            <View className="flex-row items-center gap-3">
              <SkeletonLoader
                width={theme.size['10']}
                height={theme.size['10']}
                borderRadius={theme.borderRadius.xl}
              />
              <View className="flex-1 gap-2">
                <SkeletonLoader width="60%" height={theme.size['4']} />
                <View className="flex-row gap-2">
                  <SkeletonLoader
                    width={theme.size['60']}
                    height={theme.size['5']}
                    borderRadius={theme.borderRadius['10']}
                  />
                  <SkeletonLoader
                    width={theme.size['60']}
                    height={theme.size['5']}
                    borderRadius={theme.borderRadius['10']}
                  />
                  <SkeletonLoader
                    width={theme.size['60']}
                    height={theme.size['5']}
                    borderRadius={theme.borderRadius['10']}
                  />
                </View>
              </View>
            </View>
            <SkeletonLoader width={theme.size['12']} height={theme.size['4']} />
          </View>
        ))}
      </View>
    );
  }

  if (entries.length === 0) {
    return (
      <AnimatedContent>
        <WorkoutFoodEmptyState type="food" onButtonPress={onAddFood} />
      </AnimatedContent>
    );
  }

  return (
    <AnimatedContent>
      <View className="gap-3">
        {entries.slice(0, 2).map((entry) => (
          <FoodItemCard
            key={entry.log.id}
            variant="compact"
            name={entry.displayName}
            calories={entry.nutrients.calories}
            protein={entry.nutrients.protein}
            carbs={entry.nutrients.carbs}
            fat={entry.nutrients.fat}
            portion={entry.gramWeight}
            image={entry.food?.imageUrl ? { uri: entry.food.imageUrl } : undefined}
            mealType={entry.log.type}
            intuitiveMode={intuitiveMode}
            onPress={() => onSelectEntry(entry)}
          />
        ))}

        <Button
          variant="dashed"
          size="sm"
          width="full"
          icon={Plus}
          label={t('food.meals.addFood')}
          onPress={onAddFood}
        />
      </View>
    </AnimatedContent>
  );
}

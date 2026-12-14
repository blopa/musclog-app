import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { DailySummaryCardSkeleton } from '@/components/cards/DailySummaryCard/DailySummaryCardSkeleton';
import { FoodItemCard } from '@/components/cards/FoodItemCard';
import { MealSectionHeader } from '@/components/MealSection';
import { ListAddButton } from '@/components/theme/ListAddButton';
import { SkeletonControl } from '@/components/theme/SkeletonControl';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { WeeklyReviewCard } from '@/components/WeeklyReviewCard';
import type { FoodDiaryGrouping } from '@/constants/settings';
import { useTheme } from '@/hooks/useTheme';

import { FoodQuickActions } from './FoodQuickActions';

const PLACEHOLDER_SECTIONS = ['first', 'second'];

const noop = () => undefined;

type FoodDiarySkeletonProps = {
  nutritionDisplay: string;
  compact: boolean;
  grouping: FoodDiaryGrouping;
  showReviewCard: boolean;
  onScanBarcode?: () => void;
};

export function FoodDiarySkeleton({
  nutritionDisplay,
  compact,
  grouping,
  showReviewCard,
  onScanBarcode,
}: FoodDiarySkeletonProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const bar = theme.colors.background.ink10;
  const showAddButton = !compact && grouping === 'categories';

  return (
    <View style={{ gap: theme.spacing.gap.xl }}>
      <DailySummaryCardSkeleton nutritionDisplay={nutritionDisplay} />

      {showReviewCard ? (
        <SkeletonControl className="justify-start" sizedBy={<WeeklyReviewCard compact />}>
          <SkeletonLoader width={theme.size['8']} height={theme.size['8']} color={bar} />
          <View className="gap-2">
            <SkeletonLoader width={theme.size['120']} height={theme.size['3']} color={bar} />
            <SkeletonLoader width={theme.size['96']} height={theme.size['3']} color={bar} />
          </View>
        </SkeletonControl>
      ) : null}

      <FoodQuickActions
        isLoading
        onScanBarcode={onScanBarcode}
        onSearchFood={noop}
        onMyMeals={noop}
        onMoreOptions={noop}
      />

      {PLACEHOLDER_SECTIONS.map((section) => (
        <View key={section}>
          <MealSectionHeader
            isLoading
            title={t('food.meals.breakfast')}
            totalCalories={100}
            totalProtein={10}
            totalCarbs={10}
            totalFat={10}
            compact={compact}
          />
          <View className={compact ? 'gap-2' : 'gap-3'}>
            <FoodItemCard
              isLoading
              name={t('food.meals.breakfast')}
              calories={100}
              portion={100}
              protein={10}
              carbs={10}
              fat={10}
              variant={compact ? 'compact' : 'default'}
            />
            {showAddButton ? (
              <SkeletonControl sizedBy={<ListAddButton label={t('food.meals.addFood')} />}>
                <SkeletonLoader width={theme.size['5']} height={theme.size['5']} color={bar} />
                <SkeletonLoader width={theme.size['120']} height={theme.size['3']} color={bar} />
              </SkeletonControl>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

import { SKELETON_HIDDEN_PROPS } from 'platework/src/components/SkeletonLoader';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FoodSearchItemCardSkeleton } from '@/components/cards/FoodSearchItemCard';
import { useTheme } from '@/hooks/useTheme';

import { FoodSearchSectionHeader } from './FoodSearchSectionHeader';

export const RECENT_FOODS_LIMIT = 5;

export function FoodSearchBrowseSkeleton() {
  const theme = useTheme();
  const { t } = useTranslation();

  return (
    <View {...SKELETON_HIDDEN_PROPS} style={{ padding: theme.spacing.padding.base }}>
      <FoodSearchSectionHeader
        title={t('foodSearch.recentHistory')}
        rightAction={{ label: t('foodSearch.viewAll'), onPress: () => {} }}
      />
      {Array.from({ length: RECENT_FOODS_LIMIT }, (_, index) => (
        <View key={index} className="pb-1.5">
          <FoodSearchItemCardSkeleton index={index} />
        </View>
      ))}
    </View>
  );
}

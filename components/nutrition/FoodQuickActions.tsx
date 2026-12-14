import { ListPlus, ScanLine, Search, UtensilsCrossed } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';

import { quickActionBasis } from '@/components/nutrition/quickActionBasis';
import { Button } from '@/components/theme/Button';
import { SkeletonControl } from '@/components/theme/SkeletonControl';
import { SkeletonLoader } from '@/components/theme/SkeletonLoader';
import { useTheme } from '@/hooks/useTheme';

type FoodQuickActionsProps = {
  onScanBarcode?: () => void;
  onSearchFood: () => void;
  onMyMeals: () => void;
  onMoreOptions: () => void;
  isLoading?: boolean;
};

export function FoodQuickActions({
  onScanBarcode,
  onSearchFood,
  onMyMeals,
  onMoreOptions,
  isLoading = false,
}: FoodQuickActionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const basis = quickActionBasis(fontScale);

  const slot = (key: string, button: ReactNode) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: basis }}>
      {isLoading ? (
        <SkeletonControl sizedBy={button}>
          <SkeletonLoader
            width={theme.size['4']}
            height={theme.size['4']}
            color={theme.colors.background.ink10}
          />
          <SkeletonLoader
            width={theme.size['20']}
            height={theme.size['3']}
            color={theme.colors.background.ink10}
          />
        </SkeletonControl>
      ) : (
        button
      )}
    </View>
  );

  return (
    <View className="gap-2">
      <View className="flex-row flex-wrap gap-2">
        {onScanBarcode
          ? slot(
              'scan',
              <Button
                label={t('food.actions.scanBarcode')}
                icon={ScanLine}
                variant="secondary"
                platedTone="cyan"
                size="sm"
                width="full"
                onPress={onScanBarcode}
              />
            )
          : null}
        {slot(
          'search',
          <Button
            label={t('food.actions.searchFood')}
            icon={Search}
            iconColor={theme.colors.accent.primary}
            variant="secondaryGradient"
            platedTone="primary"
            size="sm"
            width="full"
            onPress={onSearchFood}
          />
        )}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {slot(
          'meals',
          <Button
            label={t('food.actions.myMeals')}
            icon={UtensilsCrossed}
            variant="secondary"
            platedTone="yellow"
            size="sm"
            width="full"
            style={{ flexGrow: 1, justifyContent: 'center' }}
            onPress={onMyMeals}
          />
        )}
        {slot(
          'more',
          <Button
            label={t('food.actions.moreFoodOptions')}
            icon={ListPlus}
            variant="secondaryGradient"
            platedTone="lilac"
            size="sm"
            width="full"
            style={{ flexGrow: 1, justifyContent: 'center' }}
            onPress={onMoreOptions}
          />
        )}
      </View>
    </View>
  );
}

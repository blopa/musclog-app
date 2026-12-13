import { ListPlus, ScanLine, Search, UtensilsCrossed } from 'lucide-react-native';
import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, useWindowDimensions, View } from 'react-native';

import { quickActionBasis } from '@/components/nutrition/quickActionBasis';
import { SkinPressable } from '@/components/skin/SkinBox';
import { Button } from '@/components/theme/Button';
import { useDisplayFont } from '@/hooks/useDisplayFont';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';
import { SKIN_BOX_TONES, type SkinBoxTone } from '@/utils/skinBox';

type FoodQuickActionsProps = {
  onScanBarcode?: () => void;
  onSearchFood: () => void;
  onMyMeals: () => void;
  onMoreOptions: () => void;
};

export function FoodQuickActions({
  onScanBarcode,
  onSearchFood,
  onMyMeals,
  onMoreOptions,
}: FoodQuickActionsProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const displayFont = useDisplayFont();
  const { fontScale } = useWindowDimensions();
  const basis = quickActionBasis(fontScale);
  const { skin } = theme;

  const slot = (key: string, button: ReactNode) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: basis }}>
      {button}
    </View>
  );

  const renderRetroAction = (
    tone: SkinBoxTone,
    label: string,
    Icon: ComponentType<{ size: number; color: string }>,
    onPress: () => void
  ) => {
    if (!isPlated(skin)) {
      return null;
    }

    const ink = skin.tones[SKIN_BOX_TONES[tone]].ink;
    return (
      <SkinPressable
        tone={tone}
        accessibilityRole="button"
        onPress={onPress}
        className="min-h-11 flex-row items-center justify-center gap-2 px-3 py-2.5"
      >
        <Icon size={theme.iconSize.sm} color={ink} />
        <Text className="text-sm font-bold" style={[displayFont, { color: ink }]} numberOfLines={1}>
          {label}
        </Text>
      </SkinPressable>
    );
  };

  if (isPlated(skin)) {
    return (
      <View className="gap-2">
        <View className="flex-row flex-wrap gap-2">
          {onScanBarcode
            ? slot('scan', renderRetroAction('info', t('food.actions.scanBarcode'), ScanLine, onScanBarcode))
            : null}
          {slot(
            'search',
            renderRetroAction('primary', t('food.actions.searchFood'), Search, onSearchFood)
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          {slot(
            'meals',
            renderRetroAction('highlight', t('food.actions.myMeals'), UtensilsCrossed, onMyMeals)
          )}
          {slot(
            'more',
            renderRetroAction(
              'feature',
              t('food.actions.moreFoodOptions'),
              ListPlus,
              onMoreOptions
            )
          )}
        </View>
      </View>
    );
  }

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

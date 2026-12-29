import { X } from 'lucide-react-native';
import { Button } from 'platework/src/components/Button';
import { IconButton } from 'platework/src/components/IconButton';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { useEnergyUnit } from '@/hooks/useEnergyUnit';
import { useIntakeMask } from '@/hooks/useIntakeMask';

type FoodSelectionBarProps = {
  itemCount: number;
  calories: number;
  onClose: () => void;
  onActionsPress: () => void;
};

export function FoodSelectionBar({
  itemCount,
  calories,
  onClose,
  onActionsPress,
}: FoodSelectionBarProps) {
  const { t } = useTranslation();
  const { formatEnergyWithUnit } = useEnergyUnit();
  const intake = useIntakeMask();

  return (
    <View
      className="absolute bottom-0 left-0 right-0 flex-row items-center gap-3 border-t border-border-light bg-bg-card px-4 py-2"
      testID="food-selection-bar"
    >
      <IconButton
        icon={X}
        variant="ghost"
        size="sm"
        accessibilityLabel={t('food.selection.clear')}
        onPress={onClose}
      />
      <View className="min-w-0 flex-1">
        <Text className="text-base font-semibold tabular-nums text-text-primary" numberOfLines={1}>
          {t('food.selection.count', { count: itemCount })}
        </Text>
        {intake.isHidden ? null : (
          <Text className="text-xs tabular-nums text-text-secondary" numberOfLines={1}>
            {t('common.amount_kcal', {
              amount: formatEnergyWithUnit(calories),
            })}
          </Text>
        )}
      </View>
      <Button
        label={t('food.selection.actions')}
        variant="accent"
        size="sm"
        onPress={onActionsPress}
        testID="food-selection-actions"
      />
    </View>
  );
}

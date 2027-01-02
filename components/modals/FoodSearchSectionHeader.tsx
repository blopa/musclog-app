import { Lightbulb } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

type FoodSearchSectionHeaderProps = {
  title: string;
  icon?: typeof Lightbulb;
  rightAction?: {
    label: string;
    onPress: () => void;
  };
};

export function FoodSearchSectionHeader({
  title,
  icon: Icon,
  rightAction,
}: FoodSearchSectionHeaderProps) {
  const theme = useTheme();
  return (
    <View className="mb-3 flex-row items-center justify-between px-1">
      <View className="flex-row items-center gap-2">
        {Icon ? <Icon size={theme.iconSize.sm} color={theme.colors.accent.primary} /> : null}
        <Text className="text-xs font-semibold text-text-secondary">{title}</Text>
      </View>
      {rightAction ? (
        <Pressable accessibilityRole="button" onPress={rightAction.onPress} className="p-3">
          <Text className="text-xs font-semibold text-accent-primary">{rightAction.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

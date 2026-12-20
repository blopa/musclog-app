import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { SkinPressable } from '@/components/skin/SkinBox';
import { useTheme } from '@/hooks/useTheme';

export function MealPrepNavigationRow({
  title,
  description,
  icon: Icon,
  onPress,
}: {
  title: string;
  description?: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <SkinPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-card border border-border-light bg-bg-card px-4 py-4"
    >
      <Icon size={theme.iconSize.md} color={theme.colors.accent.primary} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-base font-semibold text-text-primary">{title}</Text>
        {description ? <Text className="text-sm text-text-secondary">{description}</Text> : null}
      </View>
      <ChevronRight size={theme.iconSize.sm} color={theme.colors.text.secondary} />
    </SkinPressable>
  );
}

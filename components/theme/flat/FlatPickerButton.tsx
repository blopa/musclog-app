import { ChevronDown } from 'lucide-react-native';
import type { PickerButtonProps } from 'platework/src/components/PickerButton';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, Text, View } from 'react-native';

export function FlatPickerButton({
  label,
  icon,
  onPress,
  testID,
  className,
  style,
}: PickerButtonProps) {
  const theme = useTheme();
  const baseClass =
    'h-12 w-full overflow-hidden rounded-control border border-ink/10 bg-bg-card active:bg-ink/5';

  return (
    <Pressable
      testID={testID}
      className={className ? `${baseClass} ${className}` : baseClass}
      style={style}
      onPress={onPress}
    >
      <View className="h-12 flex-row items-center justify-between px-4">
        <View className="min-w-0 flex-1 flex-row items-center gap-3">
          {icon}
          <Text className="flex-1 font-medium text-text-primary" numberOfLines={1}>
            {label}
          </Text>
        </View>
        <View className="shrink-0 justify-center pl-2">
          <ChevronDown size={theme.iconSize.lg} color={theme.colors.text.tertiary} />
        </View>
      </View>
    </Pressable>
  );
}

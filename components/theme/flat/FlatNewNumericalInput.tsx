import { Minus, Plus } from 'lucide-react-native';
import type {
  NewNumericalInputBoxProps,
  NewNumericalInputStepButtonProps,
} from 'platework/src/components/NewNumericalInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, View } from 'react-native';

export function FlatNewNumericalInputStepButton({
  direction,
  iconSize,
  accessibilityLabel,
  onPress,
  className,
  style,
}: NewNumericalInputStepButtonProps) {
  const theme = useTheme();
  const Icon = direction === 'decrease' ? Minus : Plus;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={className ? `flex-shrink-0 ${className}` : 'flex-shrink-0'}
      style={style}
      hitSlop={12}
    >
      <Icon size={iconSize} color={theme.colors.accent.primary} strokeWidth={3} />
    </Pressable>
  );
}

export function FlatNewNumericalInputBox({
  compact,
  children,
  className,
  style,
}: NewNumericalInputBoxProps) {
  const theme = useTheme();
  const baseClass = `flex w-full flex-row items-center justify-between rounded-card ${
    compact ? 'gap-0.5 px-2.5 py-1.5' : 'gap-2 px-4 py-3'
  }`;

  return (
    <View
      className={className ? `${baseClass} ${className}` : baseClass}
      style={[{ backgroundColor: theme.colors.background.tint }, style]}
    >
      {children}
    </View>
  );
}

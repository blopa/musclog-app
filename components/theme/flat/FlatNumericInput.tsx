import { ChevronDown, ChevronUp } from 'lucide-react-native';
import type {
  NumericInputBoxProps,
  NumericInputStepButtonProps,
} from 'platework/src/components/NumericInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { SkinPressable } from 'platework/src/skin/SkinBox';
import { View } from 'react-native';

export function FlatNumericInputStepButton({
  direction,
  accessibilityLabel,
  onPress,
  className,
  style,
}: NumericInputStepButtonProps) {
  const theme = useTheme();
  const Chevron = direction === 'increase' ? ChevronUp : ChevronDown;
  const baseClass =
    'w-full items-center justify-center rounded-control bg-accent-primary py-1.5 active:opacity-80';

  return (
    <SkinPressable
      tone="primary"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={className ? `${baseClass} ${className}` : baseClass}
      style={style}
      onPress={onPress}
    >
      <Chevron size={theme.iconSize.sm} color={theme.colors.text.onAccent} />
    </SkinPressable>
  );
}

export function FlatNumericInputBox({ children, className, style }: NumericInputBoxProps) {
  const baseClass =
    'flex-1 flex-col items-center gap-1 rounded-control border border-ink/10 bg-bg-card p-4';

  return (
    <View className={className ? `${baseClass} ${className}` : baseClass} style={style}>
      {children}
    </View>
  );
}

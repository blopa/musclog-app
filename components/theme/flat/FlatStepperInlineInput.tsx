import { Minus, Plus } from 'lucide-react-native';
import {
  STEPPER_INLINE_CARD_CLASS_NAME,
  type StepperInlineInputBoxProps,
  type StepperInlineInputStepButtonProps,
} from 'platework/src/components/StepperInlineInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, View } from 'react-native';

export function FlatStepperInlineInputStepButton({
  direction,
  accessibilityLabel,
  onPress,
  className,
  style,
}: StepperInlineInputStepButtonProps) {
  const theme = useTheme();
  const Icon = direction === 'decrease' ? Minus : Plus;
  const baseClass = 'h-10 min-w-[40px] items-center justify-center rounded-full border';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={className ? `${baseClass} ${className}` : baseClass}
      style={[
        {
          backgroundColor: theme.colors.tint.primary10,
          borderColor: theme.colors.tint.primary20,
        },
        style,
      ]}
      onPress={onPress}
    >
      <Icon size={theme.iconSize.lg} color={theme.colors.status.brandBright} />
    </Pressable>
  );
}

export function FlatStepperInlineInputBox({
  children,
  className,
  style,
}: StepperInlineInputBoxProps) {
  const baseClass = `${STEPPER_INLINE_CARD_CLASS_NAME} rounded-control border border-border-accent bg-bg-card`;

  return (
    <View className={className ? `${baseClass} ${className}` : baseClass} style={style}>
      {children}
    </View>
  );
}

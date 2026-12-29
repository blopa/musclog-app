import { Minus, Plus } from 'lucide-react-native';
import type {
  StepperInputStepKeyProps,
  StepperInputValueSlotProps,
} from 'platework/src/components/StepperInput';
import { useTheme } from 'platework/src/hooks/useTheme';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

export function FlatStepperInputStepKey({
  kind,
  isPortion,
  onPress,
  className,
  style,
}: StepperInputStepKeyProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { accent, background, text } = theme.colors;
  const { Icon, accessibilityLabel, fill, ink } = {
    decrease: {
      Icon: Minus,
      accessibilityLabel: t('common.decreaseValue'),
      fill: isPortion ? background.brandBlob : background.card,
      ink: isPortion ? text.primary : accent.primary,
    },
    increase: {
      Icon: Plus,
      accessibilityLabel: t('common.increaseValue'),
      fill: isPortion ? accent.primary : background.card,
      ink: isPortion ? text.onAccent : accent.primary,
    },
  }[kind];
  const baseClass =
    'h-14 min-w-[56px] flex-shrink-0 items-center justify-center rounded-control active:scale-95';

  return (
    <Pressable
      className={className ? `${baseClass} ${className}` : baseClass}
      style={[{ backgroundColor: fill }, style]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Icon size={theme.iconSize.lg} color={ink} />
    </Pressable>
  );
}

export function FlatStepperInputValueSlot({
  editing,
  isPortion,
  input,
  text,
  onPressText,
  onLayout,
  className,
  style,
}: StepperInputValueSlotProps) {
  const theme = useTheme();
  const frameClass = className
    ? `h-14 min-w-0 flex-1 rounded-control ${className}`
    : 'h-14 min-w-0 flex-1 rounded-control';
  const frameStyle = [
    { backgroundColor: isPortion ? 'transparent' : theme.colors.background.card },
    style,
  ];

  if (editing) {
    return (
      <View
        className={`${frameClass} flex-row items-center justify-center`}
        style={frameStyle}
        onLayout={onLayout}
      >
        {input}
      </View>
    );
  }

  return (
    <Pressable
      className={`${frameClass} items-center justify-center`}
      style={frameStyle}
      onPress={onPressText}
      onLayout={onLayout}
    >
      {text}
    </Pressable>
  );
}

import { Check } from 'lucide-react-native';
import type { ChipProps } from 'platework/src/components/Chip';
import { choiceProps } from 'platework/src/components/choiceProps';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable, Text } from 'react-native';

import { selectionHaptic } from '@/utils/feedbackHaptics';

export function FlatChip({
  label,
  onPress,
  selected = false,
  variant = 'outline',
  role = 'radio',
  icon: Icon,
  disabled = false,
  checkmark = false,
  idleStyle,
  accessibilityLabel,
  testID,
  className,
  style,
}: ChipProps) {
  const theme = useTheme();
  const ripple = usePressRipple();
  const isOutline = variant === 'outline';
  const isSpeech = variant === 'speech';
  const isTab = variant === 'tab';

  let surface: string;
  let ink: string;
  let textClass: string;
  if (isOutline) {
    surface = selected
      ? 'border-accent-primary bg-tint-primary-strong'
      : 'border-border-light bg-bg-card';
    ink = selected ? theme.colors.accent.primary : theme.colors.text.primary;
    textClass = selected ? 'text-accent-primary' : 'text-text-primary';
  } else if (isTab) {
    const idle = idleStyle === 'framedOnTint' ? 'bg-bg-card' : 'bg-bg-tint';
    surface = selected ? 'border-transparent bg-accent-primary' : `border-border-light ${idle}`;
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.secondary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-secondary';
  } else {
    surface = selected ? 'border-transparent bg-accent-primary' : 'border-transparent bg-bg-tint';
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.primary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-primary';
  }

  if (disabled) {
    ink = theme.colors.text.tertiary;
    textClass = 'text-text-tertiary';
  }

  return (
    <Pressable
      {...ripple}
      {...choiceProps(role, selected, onPress, disabled, selectionHaptic)}
      accessibilityLabel={accessibilityLabel}
      aria-disabled={disabled}
      disabled={disabled}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center overflow-hidden border active:opacity-70 ${
        isSpeech
          ? 'max-w-full gap-2 rounded-card rounded-bl-tag px-3 py-2'
          : `gap-1.5 rounded-control ${isTab ? 'px-4' : 'px-3'}`
      } ${surface}${className ? ` ${className}` : ''}`}
      style={style}
    >
      {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
      <Text className={`text-sm font-medium ${isSpeech ? 'shrink' : ''} ${textClass}`}>
        {label}
      </Text>
      {checkmark && selected ? <Check size={theme.iconSize.sm} color={ink} /> : null}
    </Pressable>
  );
}

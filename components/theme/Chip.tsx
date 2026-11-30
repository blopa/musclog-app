import type { LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type ChipVariant = 'outline' | 'solid' | 'speech';

export type ChipRole = 'radio' | 'checkbox' | 'button';

type ChipProps = {
  label: string;
  onPress?: () => void;
  selected?: boolean;
  variant?: ChipVariant;
  role?: ChipRole;
  icon?: LucideIcon;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

export function Chip({
  label,
  onPress,
  selected = false,
  variant = 'outline',
  role = 'radio',
  icon: Icon,
  disabled = false,
  accessibilityLabel,
  testID,
}: ChipProps) {
  const theme = useTheme();
  const isOutline = variant === 'outline';
  const isSpeech = variant === 'speech';

  let surface: string;
  let ink: string;
  let textClass: string;
  if (isOutline) {
    surface = selected
      ? 'border-accent-primary bg-accent-primary/20'
      : 'border-border-light bg-bg-card';
    ink = selected ? theme.colors.accent.primary : theme.colors.text.primary;
    textClass = selected ? 'text-accent-primary' : 'text-text-primary';
  } else {
    surface = selected ? 'border-transparent bg-accent-primary' : 'border-transparent bg-bg-tint';
    ink = selected ? theme.colors.text.onAccent : theme.colors.text.primary;
    textClass = selected ? 'text-text-on-accent' : 'text-text-primary';
  }

  if (disabled) {
    ink = theme.colors.text.tertiary;
    textClass = 'text-text-tertiary';
  }

  const checked = role === 'button' ? undefined : selected;

  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, selected: checked, disabled }}
      aria-checked={checked}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      hitSlop={4}
      className={`min-h-9 min-w-9 flex-row items-center justify-center border active:opacity-70 ${
        isSpeech
          ? 'max-w-full gap-2 rounded-card rounded-bl-tag px-3 py-2'
          : 'gap-1.5 rounded-control px-3'
      } ${surface}`}
    >
      {Icon ? <Icon size={theme.iconSize.sm} color={ink} /> : null}
      <Text className={`text-sm font-medium ${isSpeech ? 'shrink' : ''} ${textClass}`}>
        {label}
      </Text>
    </Pressable>
  );
}

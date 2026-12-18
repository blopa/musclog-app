import type { LucideIcon } from 'lucide-react-native';
import { type AccessibilityState, Pressable, Text } from 'react-native';

import { ChevronIndicator, isChevronIcon } from '@/components/theme/ChevronIndicator';
import { useTheme } from '@/hooks/useTheme';

export type TextButtonTone = 'accent' | 'danger' | 'muted' | 'inherit';

type TextButtonProps = {
  label: string;
  onPress?: () => void;
  tone?: TextButtonTone;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  align?: 'start' | 'center';
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
  testID?: string;
};

export function TextButton({
  label,
  onPress,
  tone = 'accent',
  icon: Icon,
  iconPosition = 'left',
  align = 'start',
  disabled = false,
  accessibilityLabel,
  accessibilityState,
  testID,
}: TextButtonProps) {
  const theme = useTheme();
  const toneColor =
    tone === 'inherit'
      ? undefined
      : {
          accent: theme.colors.accent.primary,
          danger: theme.colors.status.error,
          muted: theme.colors.text.secondary,
        }[tone];
  const iconColor = toneColor ?? theme.colors.text.primary;
  let iconNode = null;
  if (Icon) {
    iconNode = isChevronIcon(Icon) ? (
      <ChevronIndicator compact icon={Icon} size={theme.iconSize.sm} color={iconColor} />
    ) : (
      <Icon size={theme.iconSize.sm} color={iconColor} />
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      className={`min-h-11 flex-row items-center gap-2 active:opacity-70 ${align === 'start' ? 'self-start' : 'justify-center'} ${disabled ? 'opacity-50' : ''}`}
    >
      {iconPosition === 'left' ? iconNode : null}
      <Text
        className={`text-sm font-semibold ${tone === 'inherit' ? 'text-text-primary' : ''}`}
        style={toneColor ? { color: toneColor, flexShrink: 1 } : { flexShrink: 1 }}
      >
        {label}
      </Text>
      {iconPosition === 'right' ? iconNode : null}
    </Pressable>
  );
}

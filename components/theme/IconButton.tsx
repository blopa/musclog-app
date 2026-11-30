import type { LucideIcon } from 'lucide-react-native';
import { type AccessibilityState, Pressable } from 'react-native';

import { useTheme } from '@/hooks/useTheme';

export type IconButtonSize = 'sm' | 'md' | 'lg';

export type IconButtonVariant = 'filled' | 'elevated' | 'ghost' | 'media';

type IconButtonProps = {
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress?: () => void;
  size?: IconButtonSize;
  variant?: IconButtonVariant;
  disabled?: boolean;
  color?: string;
  accessibilityState?: AccessibilityState;
  testID?: string;
};

const SIZE = {
  sm: { box: 'h-9 w-9', icon: 'sm', hitSlop: 4 },
  md: { box: 'h-11 w-11', icon: 'md', hitSlop: 0 },
  lg: { box: 'h-12 w-12', icon: 'lg', hitSlop: 0 },
} as const;

const SURFACE: Record<IconButtonVariant, string> = {
  filled: 'rounded-control bg-bg-tint',
  elevated: 'rounded-control bg-bg-cardElevated',
  ghost: 'rounded-full',
  media: 'rounded-full',
};

export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  size = 'md',
  variant = 'filled',
  disabled = false,
  color,
  accessibilityState,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const config = SIZE[size];
  const isMedia = variant === 'media';
  let ink = color ?? (isMedia ? theme.colors.text.alwaysWhite : theme.colors.text.primary);
  if (disabled) {
    ink = isMedia ? theme.colors.overlay.alwaysWhite70 : theme.colors.text.tertiary;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={config.hitSlop}
      testID={testID}
      className={`items-center justify-center active:opacity-70 ${config.box} ${SURFACE[variant]}`}
      style={isMedia ? { backgroundColor: theme.colors.overlay.scrim60 } : undefined}
    >
      <Icon size={theme.iconSize[config.icon]} color={ink} />
    </Pressable>
  );
}

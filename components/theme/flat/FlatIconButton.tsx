import {
  ICON_BUTTON_SIZE,
  type IconButtonProps,
  type IconButtonVariant,
} from 'platework/src/components/IconButton';
import { usePressRipple } from 'platework/src/hooks/usePressRipple';
import { useTheme } from 'platework/src/hooks/useTheme';
import { Pressable } from 'react-native';

const SURFACE: Record<IconButtonVariant, string> = {
  filled: 'rounded-control bg-bg-tint',
  elevated: 'rounded-control bg-bg-cardElevated',
  ghost: 'rounded-full',
  header: 'rounded-full',
  media: 'rounded-full',
};

export function FlatIconButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  size = 'md',
  variant = 'filled',
  disabled = false,
  color,
  flatInk,
  filled = false,
  accessibilityState,
  testID,
  className,
  style,
}: IconButtonProps) {
  const theme = useTheme();
  const isMedia = variant === 'media';
  const ripple = usePressRipple(isMedia ? 'media' : 'neutral');
  const config = ICON_BUTTON_SIZE[size];
  let ink =
    color ?? flatInk ?? (isMedia ? theme.colors.text.alwaysWhite : theme.colors.text.primary);
  if (disabled) {
    ink = isMedia ? theme.colors.overlay.alwaysWhite70 : theme.colors.text.tertiary;
  }

  return (
    <Pressable
      {...ripple}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={config.hitSlop}
      testID={testID}
      className={`items-center justify-center overflow-hidden active:opacity-70 ${config.box} ${SURFACE[variant]}${className ? ` ${className}` : ''}`}
      style={[isMedia && { backgroundColor: theme.colors.overlay.scrim60 }, style]}
    >
      <Icon size={theme.iconSize[config.icon]} color={ink} fill={filled ? ink : 'none'} />
    </Pressable>
  );
}

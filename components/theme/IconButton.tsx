import type { LucideIcon } from 'lucide-react-native';
import { type AccessibilityState, Pressable } from 'react-native';

import { SkinSurface } from '@/components/skin/SkinSurface';
import { usePressTravel } from '@/components/skin/usePressTravel';
import { useTheme } from '@/hooks/useTheme';
import { isPlated, type ToneName } from '@/utils/skin';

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
  sm: { box: 'h-9 w-9', side: 36, icon: 'sm', hitSlop: 4 },
  md: { box: 'h-11 w-11', side: 44, icon: 'md', hitSlop: 0 },
  lg: { box: 'h-12 w-12', side: 48, icon: 'lg', hitSlop: 0 },
} as const;

const SURFACE: Record<IconButtonVariant, string> = {
  filled: 'rounded-control bg-bg-tint',
  elevated: 'rounded-control bg-bg-cardElevated',
  ghost: 'rounded-full',
  media: 'rounded-full',
};

export function IconButton(props: IconButtonProps) {
  const theme = useTheme();

  if (props.variant !== 'ghost' && isPlated(theme.skin)) {
    return <PlatedIconButton {...props} />;
  }

  return <FlatIconButton {...props} />;
}

function PlatedIconButton({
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
  const press = usePressTravel();
  const config = SIZE[size];
  const tone: ToneName = variant === 'media' ? 'paper' : 'dark';
  const face = config.side - theme.skin.plateOffset.sm;
  const ink = color ?? theme.skin.tones?.[tone].ink ?? theme.colors.text.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      hitSlop={config.hitSlop}
      testID={testID}
      style={disabled ? { opacity: theme.colors.opacity.medium } : undefined}
    >
      <SkinSurface
        tone={tone}
        plate="sm"
        tier="rect"
        radius={theme.borderRadius.control}
        press={press.progress}
        faceStyle={{ alignItems: 'center', height: face, justifyContent: 'center', width: face }}
      >
        <Icon size={theme.iconSize[config.icon]} color={ink} />
      </SkinSurface>
    </Pressable>
  );
}

function FlatIconButton({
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

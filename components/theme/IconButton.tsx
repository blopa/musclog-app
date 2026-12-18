import type { LucideIcon } from 'lucide-react-native';
import { type AccessibilityState, Pressable } from 'react-native';

import { PlatedKey } from '@/components/skin/PlatedKey';
import { isChevronIcon } from '@/components/theme/ChevronIndicator';
import {
  isOverflowMenuIcon,
  PlatedOverflowMenuKey,
} from '@/components/theme/PlatedOverflowMenuKey';
import { usePlatedSkin } from '@/hooks/usePlatedSkin';
import { usePressRipple } from '@/hooks/usePressRipple';
import { useTheme } from '@/hooks/useTheme';
import { isPlated } from '@/utils/skin';

export type IconButtonSize = 'sm' | 'md' | 'lg';

export type IconButtonVariant = 'filled' | 'elevated' | 'ghost' | 'header' | 'media';

type IconButtonInk =
  | { variant: 'header'; flatInk?: string; color?: never }
  | { variant?: Exclude<IconButtonVariant, 'header'>; color?: string; flatInk?: never };

type IconButtonProps = IconButtonInk & {
  icon: LucideIcon;
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress?: () => void;
  size?: IconButtonSize;
  disabled?: boolean;
  filled?: boolean;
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
  header: 'rounded-full',
  media: 'rounded-full',
};

export function IconButton(props: IconButtonProps) {
  const theme = useTheme();

  if (
    isPlated(theme.skin) &&
    (props.variant !== 'ghost' || isOverflowMenuIcon(props.icon) || isChevronIcon(props.icon))
  ) {
    return <PlatedIconButton {...props} />;
  }

  return <FlatIconButton {...props} />;
}

function PlatedIconButton({
  icon: Icon,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  size = 'md',
  variant = 'filled',
  disabled = false,
  color,
  filled = false,
  accessibilityState,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const skin = usePlatedSkin();
  const config = SIZE[size];

  if (isOverflowMenuIcon(Icon)) {
    return (
      <PlatedOverflowMenuKey
        icon={Icon}
        className={`items-center justify-center ${config.box}`}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ ...accessibilityState, disabled }}
        disabled={disabled}
        onPress={onPress}
        hitSlop={config.hitSlop}
        testID={testID}
        style={disabled ? { opacity: theme.colors.opacity.medium } : undefined}
      />
    );
  }

  const compactChevron = variant === 'ghost' && isChevronIcon(Icon);
  return (
    <PlatedKey
      className={compactChevron ? `items-center justify-center ${config.box}` : undefined}
      face={compactChevron ? 22 : config.side - skin.plateOffset.sm}
      tone={variant === 'media' ? 'paper' : 'dark'}
      radius={compactChevron ? 4 : theme.borderRadius.control}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={config.hitSlop}
      testID={testID}
      style={disabled ? { opacity: theme.colors.opacity.medium } : undefined}
    >
      {(ink) => (
        <Icon
          size={compactChevron ? 16 : theme.iconSize[config.icon]}
          color={color ?? ink}
          fill={filled ? (color ?? ink) : 'none'}
        />
      )}
    </PlatedKey>
  );
}

function FlatIconButton({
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
}: IconButtonProps) {
  const theme = useTheme();
  const isMedia = variant === 'media';
  const ripple = usePressRipple(isMedia ? 'media' : 'neutral');
  const config = SIZE[size];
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
      className={`items-center justify-center overflow-hidden active:opacity-70 ${config.box} ${SURFACE[variant]}`}
      style={isMedia ? { backgroundColor: theme.colors.overlay.scrim60 } : undefined}
    >
      <Icon size={theme.iconSize[config.icon]} color={ink} fill={filled ? ink : 'none'} />
    </Pressable>
  );
}

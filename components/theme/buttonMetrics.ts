import type { Theme } from '@/theme';
import { readableInk } from '@/theme.color';
import type { PlateSize, ToneName } from '@/utils/skin';

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type ButtonVariant =
  | 'accent'
  | 'discard'
  | 'outline'
  | 'secondary'
  | 'secondaryGradient'
  | 'gradientCta'
  | 'rose'
  | 'roseOutline';

export type ButtonMetrics = {
  minHeight: number;
  paddingVertical: number;
  paddingHorizontal: number;
  borderRadius: number;
  fontSize: number;
  fontWeight: '600';
  iconSize: number;
  gap: number;
};

export function getButtonMetrics(theme: Theme): Record<ButtonSize, ButtonMetrics> {
  const { fontSize } = theme.typography;
  const base = {
    borderRadius: theme.borderRadius.control,
    fontWeight: theme.typography.fontWeight.semibold,
  } as const;

  return {
    xs: {
      ...base,
      minHeight: 36,
      paddingVertical: theme.spacing.padding['1half'],
      paddingHorizontal: theme.spacing.padding.md,
      fontSize: fontSize.xs,
      iconSize: theme.iconSize.xs,
      gap: theme.spacing.gap.xs,
    },
    sm: {
      ...base,
      minHeight: theme.components.button.height.md,
      paddingVertical: theme.spacing.padding.sm,
      paddingHorizontal: theme.spacing.padding.md,
      fontSize: fontSize.sm,
      iconSize: theme.iconSize.sm,
      gap: theme.spacing.gap.sm,
    },
    md: {
      ...base,
      minHeight: 48,
      paddingVertical: theme.spacing.padding['2half'],
      paddingHorizontal: theme.spacing.padding.base,
      fontSize: fontSize.base,
      iconSize: theme.iconSize.md,
      gap: theme.spacing.gap.sm,
    },
    lg: {
      ...base,
      minHeight: theme.components.button.height.lg,
      paddingVertical: theme.spacing.padding.md,
      paddingHorizontal: theme.spacing.padding.lg,
      fontSize: fontSize.base,
      iconSize: theme.iconSize.lg,
      gap: theme.spacing.gap.sm,
    },
    xl: {
      ...base,
      minHeight: 56,
      paddingVertical: theme.spacing.padding['3half'],
      paddingHorizontal: theme.spacing.padding.xl,
      fontSize: fontSize.lg,
      iconSize: theme.iconSize.lg,
      gap: theme.spacing.gap.md,
    },
  };
}

export function getButtonFill(
  theme: Theme,
  variant: ButtonVariant,
  isDisabled: boolean
): string | undefined {
  if (isDisabled) {
    return variant === 'outline' || variant === 'roseOutline'
      ? undefined
      : theme.colors.background.ink10;
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'discard':
    case 'rose':
      return theme.colors.rose.brand;
    case 'secondary':
    case 'secondaryGradient':
      return theme.colors.background.tint;
    case 'outline':
    case 'roseOutline':
      return undefined;
    default:
      return theme.colors.accent.primary;
  }
}

export function getButtonInk(theme: Theme, variant: ButtonVariant, isDisabled: boolean): string {
  if (isDisabled) {
    return theme.colors.text.primary30;
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'outline':
      return theme.colors.text.secondary;
    case 'roseOutline':
      return theme.colors.rose.brand;
    case 'secondary':
    case 'secondaryGradient':
      return theme.colors.text.primary;
    case 'discard':
    case 'rose':
      return readableInk(theme.colors.rose.brand, [
        theme.colors.text.onAccent,
        theme.colors.text.alwaysWhite,
      ]);
    default:
      return theme.colors.text.onAccent;
  }
}

export function getButtonIconInk(
  theme: Theme,
  variant: ButtonVariant,
  isDisabled: boolean
): string {
  if (!isDisabled && variant === 'secondary') {
    return theme.colors.accent.primary;
  }

  return getButtonInk(theme, variant, isDisabled);
}

export function getButtonBorder(
  theme: Theme,
  variant: ButtonVariant
): { borderWidth: number; borderStyle: 'solid'; borderColor: string } {
  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'outline':
      return {
        borderWidth: theme.borderWidth.thin,
        borderStyle: 'solid',
        borderColor: theme.colors.background.ink10,
      };
    case 'roseOutline':
      return {
        borderWidth: theme.borderWidth.thin,
        borderStyle: 'solid',
        borderColor: theme.colors.rose.brand,
      };
    case 'secondary':
      return {
        borderWidth: theme.borderWidth.thin,
        borderStyle: 'solid',
        borderColor: theme.colors.border.default,
      };
    case 'secondaryGradient':
      return {
        borderWidth: theme.borderWidth.thin,
        borderStyle: 'solid',
        borderColor: theme.colors.border.brand,
      };
    default:
      return { borderWidth: 0, borderStyle: 'solid', borderColor: 'transparent' };
  }
}

export type ButtonSkinLook = {
  tone: ToneName;
  plate: PlateSize | 'none';
  tier: 'rect' | 'slab';
};

export const BUTTON_WIDTH_CLASSES = {
  full: 'w-full',
  'flex-1': 'flex-1',
  'flex-2': 'flex-[2]',
  auto: '',
} as const;

export function getButtonSkinLook(
  variant: ButtonVariant,
  size: ButtonSize,
  isDisabled: boolean
): ButtonSkinLook {
  if (isDisabled) {
    return { tone: 'dark', plate: 'none', tier: 'rect' };
  }

  const isLarge = size === 'lg' || size === 'xl';

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check
  switch (variant) {
    case 'outline':
    case 'roseOutline':
      return { tone: 'dark', plate: 'sm', tier: 'rect' };
    case 'secondary':
    case 'secondaryGradient':
      return { tone: 'dark', plate: 'sm', tier: 'rect' };
    case 'discard':
    case 'rose':
      return { tone: 'pink', plate: isLarge ? 'md' : 'sm', tier: isLarge ? 'slab' : 'rect' };
    case 'gradientCta':
      return { tone: 'yellow', plate: isLarge ? 'md' : 'sm', tier: isLarge ? 'slab' : 'rect' };
    default:
      return { tone: 'primary', plate: isLarge ? 'md' : 'sm', tier: isLarge ? 'slab' : 'rect' };
  }
}

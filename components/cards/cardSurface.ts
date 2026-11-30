import type { Theme } from '@/theme';

export type CardVariant = 'flat' | 'raised' | 'hero';

export type CardSurface = {
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
};

export function resolveCardSurface(variant: CardVariant, theme: Theme): CardSurface {
  const borderRadius = theme.borderRadius.card;

  if (variant === 'hero') {
    return {
      backgroundColor: theme.colors.colorfulCard.background,
      borderColor: theme.colors.border.default,
      borderWidth: theme.borderWidth.thin,
      borderRadius,
    };
  }

  if (variant === 'raised') {
    return {
      backgroundColor: theme.colors.background.cardElevated,
      borderColor: theme.colors.background.ink5,
      borderWidth: theme.borderWidth.thin,
      borderRadius,
    };
  }

  return {
    backgroundColor: theme.colors.background.card,
    borderColor: theme.colors.background.ink5,
    borderWidth: theme.borderWidth.thin,
    borderRadius,
  };
}

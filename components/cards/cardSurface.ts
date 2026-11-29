import type { Theme } from '@/theme';

/**
 * The app's card system has exactly two styles, plus one documented brand
 * exception (see docs/DESIGN.md § Components → Cards and modals):
 *
 * - 'flat' (default): background.card + an ink/5 hairline, no shadow. Use for
 *   almost every card — lists, stats, settings rows.
 * - 'raised': background.cardElevated + the same hairline, no shadow: the tonal
 *   step alone lifts it. Reserve for the single emphasis card on a screen. Illegal inside
 *   BottomPopUp / CenteredModal — their sheet surface is already
 *   cardElevated, so a raised card disappears into it (Android elevation can
 *   also leak through a SurfaceColorProvider fade; see AGENTS.md).
 * - 'hero': the colorfulCard fill (the card surface with a faint brand wash on
 *   dark themes) and a stronger border. Reserved for DailySummaryCard —
 *   adding a second consumer needs a documented decision, not a copy-paste.
 */
export type CardVariant = 'flat' | 'raised' | 'hero';

export type CardSurface = {
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
};

/**
 * Pulled out of GenericCard as a pure function so the two-style contract has
 * an automated test (cardSurface.test.ts) rather than relying on visual
 * review alone.
 */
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

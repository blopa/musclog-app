import type { Theme } from '@/theme';

export function sheetSurfaceColor(theme: Theme): string {
  return theme.colors.background.cardElevated;
}

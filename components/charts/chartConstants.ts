import type { Theme } from '@/theme';
import { isPlated } from '@/utils/skin';

export function chartSkinStyle(theme: Theme) {
  const { skin } = theme;

  if (!isPlated(skin) || !skin.tones) {
    return null;
  }

  const { tones } = skin;

  return {
    palette: [
      tones.primary.fill,
      tones.pink.fill,
      tones.cyan.fill,
      tones.orange.fill,
      tones.yellow.fill,
      tones.lilac.fill,
    ],
    semanticColors: new Map([
      [theme.colors.status.success, tones.primary.fill],
      [theme.colors.status.info, tones.cyan.fill],
      [theme.colors.status.error, tones.pink.fill],
      [theme.colors.status.warning, tones.orange.fill],
      [theme.colors.status.purple, tones.lilac.fill],
      [theme.colors.status.indigo, tones.lilac.fill],
    ]),
    outlineColor: skin.outlineColor,
    outlineWidth: skin.outline.regular,
  };
}

export const AREA_TOOLTIP_WIDTH = 120;
export const AREA_TOOLTIP_HEIGHT = 56;

export const MULTIPLE_LINES_CALLOUT_WIDTH = 44;
export const MULTIPLE_LINES_CALLOUT_HEIGHT = 28;
export const MULTIPLE_LINES_TOOLTIP_WIDTH = 120;
export const MULTIPLE_LINES_TOOLTIP_HEIGHT = 56;

export const STACKED_BAR_TOOLTIP_WIDTH = 90;
export const STACKED_BAR_TOOLTIP_HEIGHT = 36;

export const TRAINING_CONSISTENCY_TOOLTIP_WIDTH = 100;
export const TRAINING_CONSISTENCY_TOOLTIP_HEIGHT = 40;

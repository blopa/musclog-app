import type { Theme } from '@/theme';
import { readableInk } from '@/theme.color';
import { isPlated } from '@/utils/skin';

export function chartSkinStyle(theme: Theme) {
  const { skin, colors } = theme;

  if (!isPlated(skin)) {
    return null;
  }

  if (!skin.swatches) {
    return {
      palette: [
        colors.accent.primary,
        colors.status.info,
        colors.status.purple,
        colors.status.warning,
        colors.status.rose,
        colors.status.indigo,
      ],
      semanticColors: new Map<string, string>(),
      outlineColor: skin.outlineColor,
      outlineWidth: skin.outline.regular,
    };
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
      [colors.status.success, tones.primary.fill],
      [colors.status.info, tones.cyan.fill],
      [colors.status.error, tones.pink.fill],
      [colors.status.warning, tones.orange.fill],
      [colors.status.purple, tones.lilac.fill],
      [colors.status.indigo, tones.lilac.fill],
    ]),
    outlineColor: skin.outlineColor,
    outlineWidth: skin.outline.regular,
  };
}

export function chartLineInk(theme: Theme, lineColor: string) {
  const { skin, colors } = theme;

  if (!isPlated(skin)) {
    return colors.background.card;
  }

  const tone = Object.values(skin.tones).find(({ fill }) => fill === lineColor);

  return tone?.ink ?? readableInk(lineColor, ['#000000', '#ffffff']);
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

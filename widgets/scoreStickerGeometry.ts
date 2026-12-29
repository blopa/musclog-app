import type { BalanceWidgetRow } from './balanceWidgetSnapshot';

export type StickerColors = { fill: string; ink: string; outline: string; plate: string };

export type StickerGeometry = {
  width: number;
  height: number;
  faceWidth: number;
  faceHeight: number;
  fontSize: number;
  outline: number;
  plateOffset: number;
  radius: number;
  tilt: number;
};

const NO_SCORE = '–';
const RADIUS = 6;
const SIZES = {
  alone: { faceHeight: 40, fontSize: 27, digit: 19, padding: 14 },
  shared: { faceHeight: 26, fontSize: 17, digit: 12, padding: 12 },
};
const SHORTEST_TEXT = 2;

export function stickerText({ kind, score }: Pick<BalanceWidgetRow, 'kind' | 'score'>): string {
  return kind === 'score' ? score : NO_SCORE;
}

export function stickerGeometry({
  text,
  tilt,
  alone,
  outlineWidth,
  plateOffset,
}: {
  text: string;
  tilt: number;
  alone: boolean;
  outlineWidth: number;
  plateOffset: number;
}): StickerGeometry {
  const { faceHeight, fontSize, digit, padding } = alone ? SIZES.alone : SIZES.shared;
  const faceWidth = Math.max(SHORTEST_TEXT, text.length) * digit + padding;
  const offset = alone ? plateOffset : plateOffset - 1;
  const radians = (Math.abs(tilt) * Math.PI) / 180;
  const boxWidth = faceWidth + offset;
  const boxHeight = faceHeight + offset;

  return {
    width: Math.ceil(boxWidth * Math.cos(radians) + boxHeight * Math.sin(radians)),
    height: Math.ceil(boxWidth * Math.sin(radians) + boxHeight * Math.cos(radians)),
    faceWidth,
    faceHeight,
    fontSize,
    outline: outlineWidth,
    plateOffset: offset,
    radius: RADIUS,
    tilt,
  };
}

// Everything that changes the picture is in its name, so a drawn sticker is never stale.
export function stickerFileName(
  text: string,
  geometry: StickerGeometry,
  colors: StickerColors
): string {
  const parts = [
    text.replace(/\D/g, '') || 'none',
    geometry.faceHeight,
    geometry.fontSize,
    geometry.outline,
    geometry.plateOffset,
    geometry.tilt,
    ...Object.values(colors).map((color) => color.replace(/[^0-9a-z]/gi, '')),
  ];

  return `${parts.join('_')}.png`;
}

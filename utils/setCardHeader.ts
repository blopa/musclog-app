import { fitFontSize, WORD_GLYPH_RATIO } from '@/utils/fitText';

type SetCardHeaderFit = {
  title: string;
  typeLabels: string[];
  cardWidth: number | null;
  fontScale: number;
  titleSize: number;
  labelSize: number;
  /** Width taken by everything that is neither text nor the sticker. */
  chromeWidth: number;
  stickerWidth: number;
};

type SetCardHeaderLayout = {
  controlsBeside: boolean;
  showSticker: boolean;
};

export function layoutSetCardHeader({
  title,
  typeLabels,
  cardWidth,
  fontScale,
  titleSize,
  labelSize,
  chromeWidth,
  stickerWidth,
}: SetCardHeaderFit): SetCardHeaderLayout {
  if (cardWidth === null) {
    return { controlsBeside: true, showSticker: true };
  }

  const longestLabel = Math.max(0, ...typeLabels.map((label) => label.length));
  const labelWidth = longestLabel * labelSize * WORD_GLYPH_RATIO * fontScale;
  const room = cardWidth - chromeWidth - labelWidth;
  const titleFits = (width: number) =>
    fitFontSize(title, width / fontScale, titleSize) >= titleSize;
  const controlsBeside = titleFits(room);

  return {
    controlsBeside,
    showSticker: !controlsBeside || titleFits(room - stickerWidth),
  };
}

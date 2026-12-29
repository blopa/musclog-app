import { useMeasuredWidth } from 'platework/src/hooks/useMeasuredWidth';
import { labelsFitEvenly, WORD_GLYPH_RATIO } from 'platework/src/utils/fitText';

type OptionColumnsOptions = {
  fontSize: number;
  chrome: number;
  gap: number;
  glyphWidthRatio?: number;
};

export function useOptionColumns(
  labels: string[],
  { fontSize, chrome, gap, glyphWidthRatio = WORD_GLYPH_RATIO }: OptionColumnsOptions
) {
  const { width: gridWidth, fontScale, onLayout: onGridLayout } = useMeasuredWidth();
  const twoColumns = labelsFitEvenly(labels, gridWidth, {
    fontSize,
    chrome,
    gap,
    columns: 2,
    fontScale,
    glyphWidthRatio,
  });

  return { columns: twoColumns ? 2 : 1, onGridLayout };
}

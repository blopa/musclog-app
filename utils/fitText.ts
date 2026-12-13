/**
 * Sizing a label to the box it was given. `adjustsFontSizeToFit` would do it natively, but
 * react-native-web ignores it, so a long word ("Entrenamiento", "Masculino") overflowed its tile on
 * the web build and in the layout audit; this works out the size once, from a measured width, and
 * every platform gets the same answer.
 */

export const NUMERAL_GLYPH_RATIO = 0.62;

export const WORD_GLYPH_RATIO = 0.56;

/**
 * The largest size at which `text` fits one line of `availableWidth`, capped at `maxSize`. Worked
 * out rather than left to `adjustsFontSizeToFit`, which react-native-web ignores, so a large
 * "1,204,332" fits on every platform.
 */
export function fitFontSize(
  text: string,
  availableWidth: number,
  maxSize: number,
  glyphWidthRatio: number = NUMERAL_GLYPH_RATIO
): number {
  const widest = text.length * glyphWidthRatio;
  return widest > 0 ? Math.min(maxSize, Math.floor(availableWidth / widest)) : maxSize;
}

export function longestWord(text: string): string {
  return text
    .split(/\s+/)
    .reduce((widest, word) => (word.length > widest.length ? word : widest), '');
}

function widestWord(texts: readonly string[]): string {
  return longestWord(texts.join(' '));
}

export function insetWidth(width: number | null, inset: number): number | null {
  return width === null ? null : width - 2 * inset;
}

type FitLabelOptions = {
  maxSize: number;
  minSize: number;
  fontScale?: number;
  glyphWidthRatio?: number;
};

function fittingSize(
  word: string,
  width: number,
  maxSize: number,
  fontScale = 1,
  glyphWidthRatio?: number
): number {
  return fitFontSize(word, width / Math.max(1, fontScale), maxSize, glyphWidthRatio);
}

type Rung<Layout> = {
  room: number;
  layout: Layout;
};

type RungOptions = {
  maxSize: number;
  minSize: number;
  acceptAt: number;
  fontScale?: number;
  glyphWidthRatio?: number;
};

function pickRung<Layout>(
  word: string,
  rungs: readonly [Rung<Layout>, ...Rung<Layout>[]],
  { maxSize, minSize, acceptAt, fontScale, glyphWidthRatio }: RungOptions
): Layout & { fontSize: number } {
  const sizeIn = (room: number) => fittingSize(word, room, maxSize, fontScale, glyphWidthRatio);

  for (const { room, layout } of rungs.slice(0, -1)) {
    const size = sizeIn(room);

    if (size >= acceptAt) {
      return { ...layout, fontSize: size };
    }
  }

  const last = rungs[rungs.length - 1];

  return { ...last.layout, fontSize: Math.max(minSize, Math.min(maxSize, sizeIn(last.room))) };
}

/**
 * The line height for text drawn at a fitted `fontSize`. A class such as `text-4xl` fixes its own
 * line height, so a size set inline above it (40 over a ~35 line) leaves a line box shorter than
 * the glyphs and Android clips the descenders ("g", "p", "y"). Deriving the line height from the
 * size actually drawn keeps it in step.
 */
export function lineHeightFor(fontSize: number, ratio: number): number {
  return Math.ceil(fontSize * ratio);
}

export function fitLabelFontSize(
  text: string,
  availableWidth: number | null,
  options: FitLabelOptions
): number {
  return fitLineFontSize(longestWord(text), availableWidth, options);
}

export function fitLineFontSize(
  text: string,
  availableWidth: number | null,
  { maxSize, minSize, fontScale, glyphWidthRatio }: FitLabelOptions
): number {
  if (availableWidth === null || availableWidth <= 0) {
    return maxSize;
  }

  return Math.max(
    minSize,
    Math.min(maxSize, fittingSize(text, availableWidth, maxSize, fontScale, glyphWidthRatio))
  );
}

type EvenSplitOptions = {
  fontSize: number;
  chrome: number;
  gap: number;
  fontScale?: number;
  columns?: number;
  glyphWidthRatio?: number;
};

export function labelsFitEvenly(
  labels: string[],
  rowWidth: number | null,
  { fontSize, chrome, gap, fontScale, columns, glyphWidthRatio }: EvenSplitOptions
): boolean {
  if (rowWidth === null || rowWidth <= 0 || labels.length === 0) {
    return true;
  }

  const shared = columns ?? labels.length;
  const each = (rowWidth - gap * (shared - 1)) / shared - chrome;

  return labels.every(
    (label) =>
      fittingSize(longestWord(label), each, fontSize, fontScale, glyphWidthRatio) >= fontSize
  );
}

type ActionLabelOptions = FitLabelOptions & {
  iconWidth: number;
  gap: number;
  comfortableSize: number;
};

type ActionLabelLayout = {
  showIcon: boolean;
  fontSize: number;
};

export function layoutActionLabel(
  label: string,
  contentWidth: number | null,
  { iconWidth, gap, comfortableSize, maxSize, minSize, fontScale }: ActionLabelOptions
): ActionLabelLayout {
  if (contentWidth === null) {
    return { showIcon: true, fontSize: maxSize };
  }

  return pickRung(
    longestWord(label),
    [
      { room: contentWidth - iconWidth - gap, layout: { showIcon: true } },
      { room: contentWidth, layout: { showIcon: false } },
    ],
    { maxSize, minSize, acceptAt: comfortableSize, fontScale }
  );
}

type RowFitOptions = {
  fontSize: number;
  minSize: number;
  iconRoom: number;
  dropIcon: boolean;
  fontScale?: number;
  glyphWidthRatio?: number;
};

type ToggleRowOptions = RowFitOptions & {
  switchRoom: number;
};

type ToggleRowLayout = {
  showIcon: boolean;
  stackSwitch: boolean;
  fontSize: number;
};

export function layoutToggleRow(
  texts: string[],
  rowWidth: number | null,
  {
    fontSize,
    minSize,
    iconRoom,
    switchRoom,
    dropIcon,
    fontScale,
    glyphWidthRatio = WORD_GLYPH_RATIO,
  }: ToggleRowOptions
): ToggleRowLayout {
  const hasIcon = iconRoom > 0 && !dropIcon;

  if (rowWidth === null || rowWidth <= 0) {
    return { showIcon: hasIcon, stackSwitch: false, fontSize };
  }

  const roomWithIcon = hasIcon ? iconRoom : 0;

  return pickRung(
    widestWord(texts),
    [
      {
        room: rowWidth - roomWithIcon - switchRoom,
        layout: { showIcon: hasIcon, stackSwitch: false },
      },
      { room: rowWidth - roomWithIcon, layout: { showIcon: hasIcon, stackSwitch: true } },
      { room: rowWidth, layout: { showIcon: false, stackSwitch: true } },
    ],
    { maxSize: fontSize, minSize, acceptAt: fontSize, fontScale, glyphWidthRatio }
  );
}

type IconRowOptions = RowFitOptions & {
  trailingRoom: number;
};

type IconRowLayout = {
  showIcon: boolean;
  fontSize: number;
};

export function layoutIconRow(
  texts: string[],
  rowWidth: number | null,
  {
    fontSize,
    minSize,
    iconRoom,
    trailingRoom,
    dropIcon,
    fontScale,
    glyphWidthRatio = WORD_GLYPH_RATIO,
  }: IconRowOptions
): IconRowLayout {
  if (rowWidth === null || rowWidth <= 0) {
    return { showIcon: !dropIcon, fontSize };
  }

  const withoutIcon = { room: rowWidth - trailingRoom, layout: { showIcon: false } };

  return pickRung(
    widestWord(texts),
    dropIcon
      ? [withoutIcon]
      : [{ room: rowWidth - iconRoom - trailingRoom, layout: { showIcon: true } }, withoutIcon],
    { maxSize: fontSize, minSize, acceptAt: fontSize, fontScale, glyphWidthRatio }
  );
}

type TableColumnsOptions = {
  maxSize: number;
  minSize: number;
  padding: number;
  minBasis: number;
  fontScale?: number;
  glyphWidthRatio?: number;
};

type TableColumns = {
  fontSize: number;
  bases: number[];
};

export function layoutTableColumns(
  labels: string[],
  tableWidth: number | null,
  {
    maxSize,
    minSize,
    padding,
    minBasis,
    fontScale = 1,
    glyphWidthRatio = WORD_GLYPH_RATIO,
  }: TableColumnsOptions
): TableColumns {
  const words = labels.map(longestWord);
  const basesAt = (size: number) =>
    words.map((word) =>
      Math.max(minBasis, Math.ceil(word.length * size * glyphWidthRatio * fontScale) + padding)
    );
  const total = (bases: number[]) => bases.reduce((sum, basis) => sum + basis, 0);

  if (tableWidth === null || tableWidth <= 0) {
    return { fontSize: maxSize, bases: basesAt(maxSize) };
  }

  for (let size = maxSize; size > minSize; size -= 1) {
    const bases = basesAt(size);
    if (total(bases) <= tableWidth) {
      return { fontSize: size, bases };
    }
  }

  return { fontSize: minSize, bases: basesAt(minSize) };
}

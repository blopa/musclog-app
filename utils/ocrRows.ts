import type { OcrLine, OcrResult } from '@/services/OcrService';

type Frame = NonNullable<OcrLine['frame']>;
type PlacedLine = { text: string; frame: Frame; middle: number };

const middleOf = ({ y, height }: Frame) => y + height / 2;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

type Slope = { slope: number; weight: number };

function weightedMedianSlope(slopes: Slope[]): number {
  const half = slopes.reduce((sum, { weight }) => sum + weight, 0) / 2;
  let weightSoFar = 0;

  return (
    [...slopes]
      .sort((a, b) => a.slope - b.slope)
      .find(({ weight }) => (weightSoFar += weight) >= half)?.slope ?? 0
  );
}

function tiltOf(lines: OcrLine[]): number {
  return weightedMedianSlope(
    lines.flatMap(({ elements = [] }) => {
      const first = elements[0]?.frame;
      const last = elements.at(-1)?.frame;
      if (!first || !last || last.x <= first.x + first.width) {
        return [];
      }

      const span = last.x + last.width / 2 - first.x - first.width / 2;

      return [{ slope: (middleOf(last) - middleOf(first)) / span, weight: Math.sqrt(span) }];
    })
  );
}

export function ocrRowsText({ blocks = [] }: Pick<OcrResult, 'blocks'>): string {
  const lines = blocks.flatMap((block) => block.lines ?? [block]);
  const tilt = tiltOf(lines);
  const placed = lines
    .flatMap(({ text, frame }): PlacedLine[] =>
      frame && text.trim()
        ? [{ text, frame, middle: middleOf(frame) - tilt * (frame.x + frame.width / 2) }]
        : []
    )
    .sort((a, b) => a.middle - b.middle);
  const reach = median(placed.map(({ frame }) => frame.height)) / 2;
  const rows: PlacedLine[][] = [];

  for (const line of placed) {
    const row = rows.at(-1);
    if (
      row &&
      line.middle - row.reduce((sum, { middle }) => sum + middle, 0) / row.length < reach
    ) {
      row.push(line);
    } else {
      rows.push([line]);
    }
  }

  return rows
    .map((row) =>
      row
        .sort((a, b) => a.frame.x - b.frame.x)
        .map(({ text }) => text)
        .join(' ')
    )
    .join('\n');
}

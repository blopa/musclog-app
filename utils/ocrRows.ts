import type { OcrLine, OcrResult } from '@/services/OcrService';

type Frame = NonNullable<OcrLine['frame']>;
type PlacedLine = { text: string; frame: Frame; middle: number };

const middleOf = ({ y, height }: Frame) => y + height / 2;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function tiltOf(lines: OcrLine[]): number {
  return median(
    lines.flatMap(({ elements = [] }) => {
      const first = elements[0]?.frame;
      const last = elements.at(-1)?.frame;
      if (!first || !last || last.x <= first.x + first.width) {
        return [];
      }

      return [
        (middleOf(last) - middleOf(first)) / (last.x + last.width / 2 - first.x - first.width / 2),
      ];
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

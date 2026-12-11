import Svg, { Circle } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';

const MAX_DOTS = 40;

type HalftoneProps = {
  columns?: number;
  rows?: number;
  gap?: number;
  color: string;
  maxRadius?: number;
  minRadius?: number;
};

export function Halftone({
  columns: requestedColumns = 7,
  rows: requestedRows = 5,
  gap = 9,
  color,
  maxRadius = 2.6,
  minRadius = 0.7,
}: HalftoneProps) {
  const columns = Math.max(1, Math.min(requestedColumns, MAX_DOTS));
  const rows = Math.max(1, Math.min(requestedRows, Math.floor(MAX_DOTS / columns)));
  const width = (columns - 1) * gap + maxRadius * 2;
  const height = (rows - 1) * gap + maxRadius * 2;

  const dots: { cx: number; cy: number; r: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
      const t =
        1 - ((columns - 1 - col) / Math.max(columns - 1, 1) + row / Math.max(rows - 1, 1)) / 2;
      const r = minRadius + (maxRadius - minRadius) * t;
      dots.push({ cx: maxRadius + col * gap, cy: maxRadius + row * gap, r });
    }
  }

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      pointerEvents="none"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {dots.map((dot) => (
        <Circle key={`${dot.cx}-${dot.cy}`} cx={dot.cx} cy={dot.cy} r={dot.r} fill={color} />
      ))}
    </Svg>
  );
}

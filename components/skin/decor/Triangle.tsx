import Svg, { Polygon } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';

const REACH = 0.56;

const UNIT_VERTICES: [number, number][] = [
  [-0.38, -0.4],
  [0.42, 0],
  [-0.38, 0.4],
];

type TriangleProps = {
  size?: number;
  color: string;
  outline: string;
  outlineWidth?: number;
  rotate?: number;
};

export function Triangle({
  size = 28,
  color,
  outline,
  outlineWidth = 3,
  rotate = 0,
}: TriangleProps) {
  const centre = size / 2;
  const fit = Math.min(1, (centre - outlineWidth) / (REACH * size));
  const radians = (rotate * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const points = UNIT_VERTICES.map(([dx, dy]) => {
    const px = dx * size * fit;
    const py = dy * size * fit;

    return `${(centre + px * cos - py * sin).toFixed(2)},${(centre + px * sin + py * cos).toFixed(2)}`;
  }).join(' ');

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      pointerEvents="none"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      <Polygon
        points={points}
        fill={color}
        stroke={outline}
        strokeWidth={outlineWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}

import Svg, { Path } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';

const PERIODS = 3;
const SEGMENTS = 24;

type SquiggleProps = {
  width?: number;
  height?: number;
  color: string;
  outline: string;
  thickness?: number;
  outlineWidth?: number;
};

export function Squiggle({
  width = 56,
  height = 14,
  color,
  outline,
  thickness = 4,
  outlineWidth = 2,
}: SquiggleProps) {
  const inset = (thickness + outlineWidth * 2) / 2;
  const amplitude = (height - thickness - outlineWidth * 2) / 2;
  const centreY = height / 2;
  const startX = inset;
  const endX = width - inset;
  const span = endX - startX;

  const points: string[] = [];
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const x = startX + (span * i) / SEGMENTS;
    const y = centreY - amplitude * Math.sin((2 * Math.PI * PERIODS * i) / SEGMENTS);
    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  const d = points.join(' ');

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      pointerEvents="none"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <Path
        d={d}
        fill="none"
        stroke={outline}
        strokeWidth={thickness + outlineWidth * 2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={thickness}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}

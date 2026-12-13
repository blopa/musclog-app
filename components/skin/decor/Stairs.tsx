import Svg, { Path } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';

type StairsProps = {
  steps?: number;
  step?: number;
  color: string;
  outline: string;
  thickness?: number;
  outlineWidth?: number;
};

export function Stairs({
  steps = 4,
  step = 10,
  color,
  outline,
  thickness = 5,
  outlineWidth = 2,
}: StairsProps) {
  const size = steps * step + thickness + outlineWidth * 2;
  const inset = thickness / 2 + outlineWidth;
  const startX = inset;
  const startY = size - inset;

  const segments: string[] = [];
  let x = startX;
  let y = startY;
  for (let i = 0; i < steps; i += 1) {
    x += step;
    segments.push(`L ${x} ${y}`);
    y -= step;
    segments.push(`L ${x} ${y}`);
  }

  const d = `M ${startX} ${startY} ${segments.join(' ')}`;

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      pointerEvents="none"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      <Path
        d={d}
        fill="none"
        stroke={outline}
        strokeWidth={thickness + outlineWidth * 2}
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <Path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={thickness}
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
    </Svg>
  );
}

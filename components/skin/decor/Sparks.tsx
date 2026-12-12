import Svg, { Path } from 'react-native-svg';

import { DECORATIVE_SVG_PROPS } from '@/components/decorativeSvgProps';

const ORIGIN_X = 0.18;
const ORIGIN_Y = 0.82;
const START_RADIUS = 0.3;
const END_RADIUS = 0.9;
const ANGLES_DEGREES = [15, 45, 75];
const OUTLINE_EXTRA = 2;
const EDGE_CLEARANCE = 1;

type SparksProps = {
  size?: number;
  color: string;
  outline?: string;
  thickness?: number;
};

function rayFor(size: number, angleDegrees: number, margin: number): string {
  const radians = (angleDegrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const originX = ORIGIN_X * size;
  const originY = ORIGIN_Y * size;
  const roomX = (size - margin - originX) / Math.max(cos, 1e-6);
  const roomY = (originY - margin) / Math.max(sin, 1e-6);
  const endRadius = Math.min(END_RADIUS * size, roomX, roomY);
  const startRadius = START_RADIUS * size;
  const x1 = originX + startRadius * cos;
  const y1 = originY - startRadius * sin;
  const x2 = originX + endRadius * cos;
  const y2 = originY - endRadius * sin;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} L ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function Sparks({ size = 26, color, outline, thickness = 3 }: SparksProps) {
  const margin = (thickness + (outline ? OUTLINE_EXTRA : 0)) / 2 + EDGE_CLEARANCE;
  const rays = ANGLES_DEGREES.map((angle) => rayFor(size, angle, margin));

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      pointerEvents="none"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      {outline
        ? rays.map((d) => (
            <Path
              key={`outline-${d}`}
              d={d}
              fill="none"
              stroke={outline}
              strokeWidth={thickness + OUTLINE_EXTRA}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))
        : null}
      {rays.map((d) => (
        <Path
          key={`color-${d}`}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

import type { ToneName } from '@/utils/skin';

export type DecorShape = 'squiggle' | 'triangle' | 'halftone' | 'sparks' | 'stairs';

export type DecorAnchor = 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight';

export type DecorPlacement = {
  shape: DecorShape;
  tone: ToneName;
  anchor: DecorAnchor;
  x?: number;
  y?: number;
  rotate?: number;
  size?: number;
};

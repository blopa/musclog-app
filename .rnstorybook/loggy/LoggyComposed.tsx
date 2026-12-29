import { DECORATIVE_SVG_PROPS } from 'platework/src/utils/decorativeSvgProps';
import type { ReactNode } from 'react';
import Svg, { G, Path } from 'react-native-svg';

import { LOGGY_POSES } from '@/components/loggy/animated/loggyPoses';
import { type LoggyClock, LoggyLayer } from '@/components/loggy/LoggyLayer';
import type { LoggyColors } from '@/components/loggy/useLoggyColors';
import type { LoggyPoseName } from '@/components/LoggyPose';
import type { LoggyAnimation } from '@/utils/loggyAnimation';

import {
  catalogue,
  type CatalogueNode,
  FACE_LAYER_ID,
  FACE_TOKEN,
  type PoseLayer,
  viewBoxSize,
} from './catalogue';

const IDLE_GROUP_ID = 'loggy-idle';
const UPPER_GROUP_ID = 'upper';
const THEMED_COLOR = /var\(--loggy-(body|shade|deep),\s*#[0-9a-f]{6}\)/gi;

const PAINT_PROPS: Record<string, string> = {
  fill: 'fill',
  stroke: 'stroke',
  'stroke-width': 'strokeWidth',
  'stroke-linejoin': 'strokeLinejoin',
};

export function paintFor(cls: string, colors: LoggyColors): Record<string, string> {
  const declarations = catalogue.palette.find((entry) => entry.cls === cls)?.declarations ?? {};

  return Object.fromEntries(
    Object.entries(declarations).flatMap(([property, value]) => {
      const prop = PAINT_PROPS[property];

      return prop
        ? [[prop, value.replace(THEMED_COLOR, (_match, role) => colors[role as keyof LoggyColors])]]
        : [];
    })
  );
}

type DrawContext = {
  animation?: LoggyAnimation;
  clock?: LoggyClock;
  colors: LoggyColors;
};

function drawNode(node: CatalogueNode, context: DrawContext, key: number): ReactNode {
  if (node.tag === 'path') {
    return <Path key={key} d={node.d} {...paintFor(node.cls, context.colors)} />;
  }

  const children = node.children.map((child, index) => drawNode(child, context, index));
  const layer = context.animation?.layers[node.id];

  return layer ? (
    <LoggyLayer key={key} clock={context.clock} layer={layer}>
      {children}
    </LoggyLayer>
  ) : (
    <G key={key}>{children}</G>
  );
}

export function LoggyNodes({
  nodes,
  viewBox,
  height,
  colors,
}: {
  nodes: CatalogueNode[];
  viewBox: string;
  height: number;
  colors: LoggyColors;
}) {
  const [boxWidth, boxHeight] = viewBoxSize(viewBox);

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      viewBox={viewBox}
      width={(height * boxWidth) / boxHeight}
      height={height}
    >
      {nodes.map((node, index) => drawNode(node, { colors }, index))}
    </Svg>
  );
}

function expandLayer(layer: PoseLayer, face: string, hidden: ReadonlySet<string>): CatalogueNode[] {
  if (layer === FACE_TOKEN) {
    return hidden.has(FACE_LAYER_ID) ? [] : [catalogue.faces[face]];
  }

  if (typeof layer === 'string') {
    const part = catalogue.parts[layer];

    return hidden.has(part.id) ? [] : [part];
  }

  if (hidden.has(layer.group)) {
    return [];
  }

  return [
    {
      tag: 'g',
      id: layer.group,
      children: layer.children.flatMap((child) => expandLayer(child, face, hidden)),
    },
  ];
}

function groupUpper(nodes: CatalogueNode[], members: readonly string[]): CatalogueNode[] {
  const wanted = new Set(members);
  const indexes = nodes.flatMap((node, index) =>
    node.tag === 'g' && wanted.has(node.id) ? [index] : []
  );

  if (!indexes.length) {
    return nodes;
  }

  const first = indexes[0];
  const last = indexes[indexes.length - 1];

  return [
    ...nodes.slice(0, first),
    { tag: 'g', id: UPPER_GROUP_ID, children: nodes.slice(first, last + 1) },
    ...nodes.slice(last + 1),
  ];
}

export type LoggyComposedProps = {
  pose: LoggyPoseName;
  face?: string;
  viewBox?: string;
  hidden?: readonly string[];
  colors: LoggyColors;
  height: number;
  clock?: LoggyClock;
};

export function LoggyComposed({
  pose,
  face,
  viewBox = catalogue.poses[pose].viewBox,
  hidden = [],
  colors,
  height,
  clock,
}: LoggyComposedProps) {
  const spec = catalogue.poses[pose];
  const hiddenIds = new Set(hidden);
  const stack = spec.layers.flatMap((layer) => expandLayer(layer, face ?? spec.face, hiddenIds));
  const nodes: CatalogueNode[] = [
    { tag: 'g', id: IDLE_GROUP_ID, children: groupUpper(stack, spec.upper) },
  ];
  const [boxWidth, boxHeight] = viewBoxSize(viewBox);
  const context: DrawContext = {
    animation: clock ? LOGGY_POSES[pose].animation : undefined,
    clock,
    colors,
  };

  return (
    <Svg
      {...DECORATIVE_SVG_PROPS}
      viewBox={viewBox}
      width={(height * boxWidth) / boxHeight}
      height={height}
    >
      {nodes.map((node, index) => drawNode(node, context, index))}
    </Svg>
  );
}

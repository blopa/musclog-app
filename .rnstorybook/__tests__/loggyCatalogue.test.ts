import { readFileSync } from 'fs';
import { join } from 'path';

import {
  bodyBounds,
  catalogue,
  type CatalogueNode,
  FACE_LAYER_ID,
  FACE_NAMES,
  FACE_TOKEN,
  LAYER_IDS,
  PART_REFS,
  type PoseLayer,
  POSE_NAMES,
  posesUsingPart,
  viewBoxAround,
  viewBoxSize,
} from '../loggy/catalogue';

const ANIMATED_DIR = join(__dirname, '..', '..', 'components', 'loggy', 'animated');
const registry = readFileSync(join(ANIMATED_DIR, 'loggyPoses.ts'), 'utf8');
const SHIPPED_POSES = [...registry.matchAll(/^ {2}(\w+): Loggy\w+Animated,$/gm)].map(
  (match) => match[1]
);

function keyframedLayers(name: string): string[] {
  const file = `Loggy${name[0].toUpperCase()}${name.slice(1)}Animated.tsx`;
  const source = readFileSync(join(ANIMATED_DIR, file), 'utf8');

  return [...source.matchAll(/^ {4}'?([\w-]+)'?: \{\n {6}origin/gm)].map((match) => match[1]);
}

function groupIds(node: CatalogueNode): string[] {
  return node.tag === 'path' ? [] : [node.id, ...node.children.flatMap(groupIds)];
}

function idsOfPose(name: (typeof POSE_NAMES)[number]): Set<string> {
  const spec = catalogue.poses[name];
  const ids = new Set(['upper', 'loggy-idle']);
  const visit = (layer: PoseLayer) => {
    if (layer === FACE_TOKEN) {
      groupIds(catalogue.faces[spec.face]).forEach((id) => ids.add(id));
    } else if (typeof layer === 'string') {
      groupIds(catalogue.parts[layer]).forEach((id) => ids.add(id));
    } else {
      ids.add(layer.group);
      layer.children.forEach(visit);
    }
  };

  spec.layers.forEach(visit);

  return ids;
}

describe('Loggy catalogue (Storybook)', () => {
  it('has a pose for every component the app ships, and no other', () => {
    expect(SHIPPED_POSES.length).toBeGreaterThan(0);
    expect([...POSE_NAMES].sort()).toEqual([...SHIPPED_POSES].sort());
  });

  it.each(POSE_NAMES)(
    'finds every layer that the %s keyframes move in the composed tree',
    (name) => {
      const ids = idsOfPose(name);

      const layers = keyframedLayers(name);

      expect(layers.length).toBeGreaterThan(0);

      for (const layer of layers) {
        expect(ids.has(layer)).toBe(true);
      }
    }
  );

  it('lists the layers a viewer can hide, the face included', () => {
    expect(LAYER_IDS).toContain(FACE_LAYER_ID);
    expect(LAYER_IDS).toContain('arm-l');
    expect(LAYER_IDS).toEqual([...LAYER_IDS].sort());
  });

  it('knows which poses use a part and which face names exist', () => {
    expect(posesUsingPart('leg-l/standing').length).toBeGreaterThan(1);
    expect(PART_REFS).toContain('leg-l/standing');
    expect(FACE_NAMES).toEqual(Object.keys(catalogue.faces));
  });

  it('crops a face to the body of its pose and pads the box', () => {
    const box = bodyBounds('default');

    expect(box).not.toBeNull();

    const [width, height] = viewBoxSize(viewBoxAround(box!));

    expect(width).toBeGreaterThan(box![2] - box![0]);
    expect(height).toBeGreaterThan(box![3] - box![1]);
  });
});

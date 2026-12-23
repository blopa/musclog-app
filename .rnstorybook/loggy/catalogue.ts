import type { LoggyPoseName } from '@/components/LoggyPose';

import raw from './loggyCatalogue.generated.json';

export type CataloguePath = { tag: 'path'; cls: string; d: string };
export type CatalogueGroup = { tag: 'g'; id: string; children: CatalogueNode[] };
export type CatalogueNode = CataloguePath | CatalogueGroup;
export type PoseLayer = string | { group: string; children: PoseLayer[] };
export type Box = readonly [minX: number, minY: number, maxX: number, maxY: number];

export type CataloguePose = {
  viewBox: string;
  face: string;
  upper: string[];
  layers: PoseLayer[];
};

export type PaletteEntry = {
  cls: string;
  declarations: Record<string, string>;
  note: string;
};

type Catalogue = {
  palette: PaletteEntry[];
  faceOrder: string[];
  faces: Record<string, CatalogueGroup>;
  parts: Record<string, CatalogueGroup>;
  poses: Record<LoggyPoseName, CataloguePose>;
  bounds: Record<string, Box>;
};

export const catalogue = raw as unknown as Catalogue;

export const FACE_TOKEN = '@face';
export const FACE_LAYER_ID = 'face';

export const POSE_NAMES = Object.keys(catalogue.poses) as LoggyPoseName[];
export const FACE_NAMES = catalogue.faceOrder;
export const PART_REFS = Object.keys(catalogue.parts);

function layerIds(layers: PoseLayer[]): string[] {
  return layers.flatMap((layer) => {
    if (layer === FACE_TOKEN) {
      return [FACE_LAYER_ID];
    }

    if (typeof layer === 'string') {
      return [layer.split('/')[0]];
    }

    return [layer.group, ...layerIds(layer.children)];
  });
}

function partRefsOf(layers: PoseLayer[]): string[] {
  return layers.flatMap((layer) => {
    if (layer === FACE_TOKEN) {
      return [];
    }

    return typeof layer === 'string' ? [layer] : partRefsOf(layer.children);
  });
}

export const LAYER_IDS = [
  ...new Set(POSE_NAMES.flatMap((name) => layerIds(catalogue.poses[name].layers))),
].sort();

export function posesUsingPart(ref: string): LoggyPoseName[] {
  return POSE_NAMES.filter((name) => partRefsOf(catalogue.poses[name].layers).includes(ref));
}

export function posesWearingFace(face: string): LoggyPoseName[] {
  return POSE_NAMES.filter((name) => catalogue.poses[name].face === face);
}

export function bodyBounds(pose: LoggyPoseName): Box | null {
  const body = partRefsOf(catalogue.poses[pose].layers).find((ref) => ref.startsWith('log/'));

  return body ? catalogue.bounds[body] : null;
}

export function viewBoxAround(box: Box): string {
  const [minX, minY, maxX, maxY] = box;
  const pad = Math.max(maxX - minX, maxY - minY) * 0.06 + 4;

  return [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2]
    .map((value) => Math.round(value * 10) / 10)
    .join(' ');
}

export function viewBoxSize(viewBox: string): readonly [width: number, height: number] {
  const [, , width, height] = viewBox.split(' ').map(Number);

  return [width, height];
}
